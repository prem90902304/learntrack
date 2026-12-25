import { useMemo, useState } from 'react';
import {
  addDays,
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from 'date-fns';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card.tsx';
import { Button } from '@/src/components/ui/button.tsx';
import { formatDisplayDate, formatDuration, getStatusColorClass } from '@/src/lib/utils.ts';
import type { DashboardStats, LearningSessionRecord } from '@/src/shared/types.ts';

interface CalendarViewProps {
  sessions: LearningSessionRecord[];
  stats: DashboardStats;
  todayDate: string;
  onLogSession: (date: string) => void;
  onEditSession: (session: LearningSessionRecord) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getIntensityBg(minutes: number): string {
  if (minutes <= 0) return 'transparent';
  if (minutes < 45) return 'var(--heatmap-1)';
  if (minutes < 105) return 'var(--heatmap-2)';
  if (minutes < 180) return 'var(--heatmap-3)';
  return 'var(--heatmap-4)';
}

export function CalendarView({
  sessions,
  stats,
  todayDate,
  onLogSession,
  onEditSession,
}: CalendarViewProps) {
  const [mode, setMode] = useState<'month' | 'week'>('month');
  const [anchorDate, setAnchorDate] = useState(() => parseISO(todayDate));
  const [selectedDate, setSelectedDate] = useState<string>(todayDate);

  const sessionsByDate = useMemo(() => {
    const map = new Map<string, LearningSessionRecord[]>();
    for (const s of sessions) {
      const arr = map.get(s.sessionDate) || [];
      arr.push(s);
      map.set(s.sessionDate, arr);
    }
    return map;
  }, [sessions]);

  const calendarDays = useMemo(() => {
    if (mode === 'week') {
      const start = startOfWeek(anchorDate, { weekStartsOn: 0 });
      return Array.from({ length: 7 }, (_, i) => addDays(start, i));
    }
    const start = startOfWeek(startOfMonth(anchorDate), { weekStartsOn: 0 });
    const end = endOfWeek(endOfMonth(anchorDate), { weekStartsOn: 0 });
    const days: Date[] = [];
    let cursor = start;
    while (cursor <= end) {
      days.push(cursor);
      cursor = addDays(cursor, 1);
    }
    return days;
  }, [mode, anchorDate]);

  const selectedSessions = sessionsByDate.get(selectedDate) || [];
  const selectedTotalMin = selectedSessions.reduce((acc, s) => acc + s.durationMinutes, 0);

  const handlePrev = () => {
    setAnchorDate((d) => (mode === 'month' ? subMonths(d, 1) : subWeeks(d, 1)));
  };

  const handleNext = () => {
    setAnchorDate((d) => (mode === 'month' ? addMonths(d, 1) : addWeeks(d, 1)));
  };

  const handleToday = () => {
    setAnchorDate(parseISO(todayDate));
    setSelectedDate(todayDate);
  };

  return (
    <div className="space-y-5">
      {/* Streak & Consistency Summary Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Card className="p-3.5">
          <p className="text-[11px] text-muted-foreground">Current Streak</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
            {stats.currentStreak}d
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] text-muted-foreground">Longest Streak</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
            {stats.longestStreak}d
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] text-muted-foreground">Total Active Days</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
            {stats.totalLearningDays}
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] text-muted-foreground">Inactive (This Month)</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
            {stats.totalInactiveDaysThisMonth}
          </p>
        </Card>
        <Card className="p-3.5 col-span-2 md:col-span-1">
          <p className="text-[11px] text-muted-foreground">Monthly Consistency</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
            {stats.monthlyConsistencyPercentage}%
          </p>
        </Card>
      </div>

      {/* Main calendar + inspector */}
      <div className="grid xl:grid-cols-12 gap-4 items-start">
        <Card className="xl:col-span-8">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Button variant="outline" size="icon" className="h-8 w-8" onClick={handlePrev} aria-label="Previous period">
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <h2 className="font-display text-base font-semibold min-w-[155px] text-center">
                  {mode === 'month'
                    ? format(anchorDate, 'MMMM yyyy')
                    : `Week of ${format(startOfWeek(anchorDate), 'MMM d, yyyy')}`}
                </h2>
                <Button variant="outline" size="icon" className="h-8 w-8" onClick={handleNext} aria-label="Next period">
                  <ChevronRight className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="sm" onClick={handleToday}>
                  Today
                </Button>
              </div>

              <div className="flex items-center gap-1 p-1 rounded-lg bg-secondary/70">
                <button
                  type="button"
                  onClick={() => setMode('week')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    mode === 'week'
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Weekly
                </button>
                <button
                  type="button"
                  onClick={() => setMode('month')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    mode === 'month'
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Monthly
                </button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="pt-0">
            <div className="grid grid-cols-7 gap-1.5 mb-2 text-center text-[11px] font-medium text-muted-foreground">
              {WEEKDAYS.map((wd) => (
                <div key={wd} className="py-1">
                  {wd}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calendarDays.map((day) => {
                const key = format(day, 'yyyy-MM-dd');
                const daySessions = sessionsByDate.get(key) || [];
                const totalMinutes = daySessions.reduce((acc, s) => acc + s.durationMinutes, 0);
                const isToday = key === todayDate;
                const isSelected = key === selectedDate;
                const isFuture = key > todayDate;
                const inMonth = mode === 'week' || isSameMonth(day, anchorDate);
                const isMissed = !isFuture && key < todayDate && daySessions.length === 0 && inMonth;

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedDate(key)}
                    className={`group relative flex flex-col justify-between rounded-lg border p-2 text-left transition-all cursor-pointer ${
                      mode === 'week' ? 'min-h-[120px]' : 'min-h-[76px] sm:min-h-[86px]'
                    } ${
                      isSelected
                        ? 'border-primary ring-1 ring-primary'
                        : isToday
                          ? 'border-primary/60'
                          : 'border-border/80 hover:border-border'
                    } ${!inMonth ? 'opacity-40' : ''}`}
                    style={{
                      backgroundColor:
                        totalMinutes > 0 ? getIntensityBg(totalMinutes) : undefined,
                    }}
                  >
                    <div className="flex items-center justify-between gap-1 w-full">
                      <span
                        className={`font-mono text-xs tabular-nums ${
                          isToday
                            ? 'font-semibold text-primary'
                            : totalMinutes >= 105
                              ? 'font-semibold text-white'
                              : 'text-foreground'
                        }`}
                      >
                        {format(day, 'd')}
                      </span>
                      {mode === 'week' && (
                        <span
                          className={`text-[10px] ${
                            totalMinutes >= 105 ? 'text-white/80' : 'text-muted-foreground'
                          }`}
                        >
                          {format(day, 'EEE')}
                        </span>
                      )}
                    </div>

                    <div className="mt-auto">
                      {daySessions.length > 0 ? (
                        <div
                          className={`font-mono text-[10px] sm:text-[11px] tabular-nums leading-tight ${
                            totalMinutes >= 105 ? 'text-white' : 'text-foreground'
                          }`}
                        >
                          <div className="font-medium">{formatDuration(totalMinutes)}</div>
                          <div
                            className={`hidden sm:block ${
                              totalMinutes >= 105 ? 'text-white/80' : 'text-muted-foreground'
                            }`}
                          >
                            {daySessions.length} session{daySessions.length === 1 ? '' : 's'}
                          </div>
                        </div>
                      ) : isMissed ? (
                        <span className="text-[10px] text-muted-foreground/75">Missed</span>
                      ) : isFuture ? (
                        <span className="text-[10px] text-muted-foreground/45">—</span>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Selected Date Inspector */}
        <Card className="xl:col-span-4">
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <CardTitle>{formatDisplayDate(selectedDate, 'EEEE, MMM d')}</CardTitle>
                <CardDescription>
                  {selectedDate > todayDate
                    ? 'Future date — not counted toward streak'
                    : selectedSessions.length > 0
                      ? `Day ${selectedSessions[0].learningDayNumber} · ${formatDuration(selectedTotalMin)} logged`
                      : selectedDate === todayDate
                        ? 'No activity logged yet today'
                        : 'Missed day — no session recorded'}
                </CardDescription>
              </div>
              <Button size="sm" variant="outline" onClick={() => onLogSession(selectedDate)}>
                <Plus className="h-3.5 w-3.5" />
                Log
              </Button>
            </div>
          </CardHeader>
          <CardContent className="pt-1">
            {selectedSessions.length === 0 ? (
              <div className="py-10 text-center space-y-2 border-t border-border/60">
                <p className="text-sm text-muted-foreground">No sessions recorded on this date.</p>
                <Button size="sm" onClick={() => onLogSession(selectedDate)}>
                  Add Session for {formatDisplayDate(selectedDate, 'MMM d')}
                </Button>
              </div>
            ) : (
              <div className="divide-y divide-border/70 border-t border-border/60">
                {selectedSessions.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onEditSession(s)}
                    className="w-full py-3 text-left hover:bg-secondary/30 transition-colors rounded px-1 -mx-1 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <span
                          className="h-2 w-2 rounded-[2px]"
                          style={{ backgroundColor: s.subjectColor }}
                        />
                        {s.subjectName}
                      </span>
                      <span className={`font-medium ${getStatusColorClass(s.status)}`}>
                        {s.status}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-foreground">{s.topicName}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-muted-foreground tabular-nums">
                      {s.startTime} · {formatDuration(s.durationMinutes)}
                      {s.problemsSolved > 0 ? ` · ${s.problemsSolved} problems` : ''}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
