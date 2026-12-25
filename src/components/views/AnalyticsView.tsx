import { Download } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card.tsx';
import { Button } from '@/src/components/ui/button.tsx';
import { ProgressBar } from '@/src/components/ui/switch-progress.tsx';
import { downloadCsv, formatDisplayDate, formatDuration } from '@/src/lib/utils.ts';
import type { AppBootstrapData } from '@/src/shared/types.ts';

interface AnalyticsViewProps {
  data: AppBootstrapData;
}

export function AnalyticsView({ data }: AnalyticsViewProps) {
  const { weeklyReport, monthlyReport, sessions, stats } = data;

  const tooltipStyle = {
    backgroundColor: 'var(--popover)',
    border: '1px solid var(--border)',
    borderRadius: '8px',
    fontSize: '12px',
    color: 'var(--foreground)',
  };

  const handleExportSessionsCsv = () => {
    downloadCsv(
      `learntrack-sessions-${data.todayDate}.csv`,
      [
        'Date',
        'Learning Day',
        'Subject',
        'Topic',
        'Subtopics',
        'Start Time',
        'Duration (min)',
        'Problems Solved',
        'Difficulty',
        'Understanding',
        'Status',
        'Description',
        'Personal Notes',
        'Improvement Notes',
      ],
      sessions.map((s) => [
        s.sessionDate,
        s.learningDayNumber,
        s.subjectName,
        s.topicName,
        s.subtopics,
        s.startTime,
        s.durationMinutes,
        s.problemsSolved,
        s.difficulty,
        s.understanding,
        s.status,
        s.description,
        s.personalNotes,
        s.improvementNotes,
      ]),
    );
  };

  const handleExportWeeklyCsv = () => {
    downloadCsv(
      `learntrack-weekly-report-${weeklyReport.endDate}.csv`,
      ['Date', 'Day', 'Study Minutes', 'Study Hours', 'Sessions', 'Problems Solved'],
      weeklyReport.dailyBreakdown.map((d) => [
        d.date,
        d.label,
        d.minutes,
        d.hours,
        d.sessions,
        d.problems,
      ]),
    );
  };

  const handleExportMonthlyCsv = () => {
    downloadCsv(
      `learntrack-monthly-report-${monthlyReport.monthKey}.csv`,
      ['Subject', 'Hours This Month', 'Problems This Month', 'Topic Completion %'],
      monthlyReport.subjectBreakdown.map((s) => [
        s.subjectName,
        s.hours,
        s.problems,
        `${s.completionPercentage}%`,
      ]),
    );
  };

  const formatDelta = (delta: number) => {
    if (delta === 0) return 'Same as last week';
    return delta > 0 ? `+${delta}% vs previous week` : `${delta}% vs previous week`;
  };

  return (
    <div className="space-y-6">
      {/* Header export toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          All metrics are derived directly from your logged sessions, completed topics, and
          revisions.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportWeeklyCsv}>
            <Download className="h-3.5 w-3.5" />
            Weekly CSV
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportMonthlyCsv}>
            <Download className="h-3.5 w-3.5" />
            Monthly CSV
          </Button>
          <Button variant="default" size="sm" onClick={handleExportSessionsCsv}>
            <Download className="h-3.5 w-3.5" />
            All Sessions CSV
          </Button>
        </div>
      </div>

      {/* Weekly Report */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-semibold">Weekly Report</h2>
          <span className="text-xs font-mono text-muted-foreground">
            {formatDisplayDate(weeklyReport.startDate, 'MMM d')} –{' '}
            {formatDisplayDate(weeklyReport.endDate, 'MMM d, yyyy')}
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Card className="p-4">
            <p className="text-xs text-muted-foreground">Active Learning Days</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums">
              {weeklyReport.activeDays} / 7
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
              Prev week: {weeklyReport.prevWeekActiveDays} days
            </p>
          </Card>

          <Card className="p-4">
            <p className="text-xs text-muted-foreground">Study Hours</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums">
              {weeklyReport.totalHours}h
            </p>
            <p
              className={`mt-1 text-[11px] tabular-nums ${
                weeklyReport.hoursDeltaPercent >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {formatDelta(weeklyReport.hoursDeltaPercent)}
            </p>
          </Card>

          <Card className="p-4">
            <p className="text-xs text-muted-foreground">Topics Completed</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums">
              {weeklyReport.topicsCompleted}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
              Prev week: {weeklyReport.prevWeekTopicsCompleted}
            </p>
          </Card>

          <Card className="p-4">
            <p className="text-xs text-muted-foreground">Problems Solved</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums">
              {weeklyReport.problemsSolved}
            </p>
            <p
              className={`mt-1 text-[11px] tabular-nums ${
                weeklyReport.problemsDeltaPercent >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {formatDelta(weeklyReport.problemsDeltaPercent)}
            </p>
          </Card>
        </div>

        <div className="grid lg:grid-cols-12 gap-4">
          <Card className="lg:col-span-7">
            <CardHeader className="pb-2">
              <CardTitle>Daily Study &amp; Problem Output</CardTitle>
              <CardDescription>Minutes studied per day this week</CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={weeklyReport.dailyBreakdown}
                    margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid
                      stroke="var(--chart-grid)"
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: 'var(--chart-axis)', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: 'var(--chart-axis)', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      unit="m"
                    />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(val: unknown) => [formatDuration(Number(val)), 'Duration']}
                    />
                    <Bar dataKey="minutes" fill="var(--primary)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader className="pb-2">
              <CardTitle>Subject Performance This Week</CardTitle>
              <CardDescription>Hours and problems grouped by subject</CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              {weeklyReport.subjectPerformance.length === 0 ? (
                <div className="py-12 text-center text-sm text-muted-foreground">
                  No sessions logged in the past 7 days.
                </div>
              ) : (
                <div className="space-y-3">
                  {weeklyReport.subjectPerformance.map((sp) => (
                    <div key={sp.subjectName} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-2 w-2 rounded-[2px] shrink-0"
                            style={{ backgroundColor: sp.color }}
                          />
                          <span className="truncate font-medium text-foreground">
                            {sp.subjectName}
                          </span>
                        </div>
                        <span className="font-mono tabular-nums text-muted-foreground shrink-0">
                          {sp.hours}h · {sp.problems} prob
                        </span>
                      </div>
                      <ProgressBar
                        value={
                          weeklyReport.totalMinutes > 0
                            ? (sp.minutes / weeklyReport.totalMinutes) * 100
                            : 0
                        }
                        color={sp.color}
                      />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Monthly Report */}
      <section className="space-y-3 pt-2 border-t border-border">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pt-3">
          <h2 className="font-display text-lg font-semibold">
            Monthly Report — {monthlyReport.monthLabel}
          </h2>
          <span className="text-xs font-mono text-muted-foreground tabular-nums">
            Day {monthlyReport.elapsedDays} of month · {stats.totalInactiveDaysThisMonth} inactive
            day{stats.totalInactiveDaysThisMonth === 1 ? '' : 's'}
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <Card className="p-4">
            <p className="text-xs text-muted-foreground">Total Study Hours</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums">
              {monthlyReport.totalHours}h
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-muted-foreground">Learning Consistency</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums">
              {monthlyReport.consistencyPercentage}%
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
              {monthlyReport.activeDays} / {monthlyReport.elapsedDays} elapsed days
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-muted-foreground">Topics Completed</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums">
              {monthlyReport.topicsCompleted}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-muted-foreground">Problems Solved</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums">
              {monthlyReport.problemsSolved}
            </p>
          </Card>
          <Card className="p-4 col-span-2 lg:col-span-1">
            <p className="text-xs text-muted-foreground">Overall Syllabus</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums">
              {monthlyReport.progressPercentage}%
            </p>
            <ProgressBar value={monthlyReport.progressPercentage} className="mt-2" />
          </Card>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle>Monthly Achievements</CardTitle>
              <CardDescription>Milestones unlocked from recorded data</CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              {monthlyReport.achievements.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4">
                  Log sessions this month to unlock measurable achievements.
                </p>
              ) : (
                <ul className="space-y-2.5 text-sm">
                  {monthlyReport.achievements.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-foreground/90">
                      <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle>Improvement Areas</CardTitle>
              <CardDescription>Recommended focus based on gaps and revisions</CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              {monthlyReport.improvementAreas.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4">
                  No major gaps detected right now. Keep maintaining your pace.
                </p>
              ) : (
                <ul className="space-y-2.5 text-sm">
                  {monthlyReport.improvementAreas.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-foreground/90">
                      <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-amber-500 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        {monthlyReport.subjectBreakdown.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle>Monthly Subject Breakdown</CardTitle>
              <CardDescription>Activity and completion percentage across subjects</CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs text-muted-foreground">
                      <th className="py-2 pr-4 font-medium">Subject</th>
                      <th className="py-2 pr-4 font-medium text-right">Hours This Month</th>
                      <th className="py-2 pr-4 font-medium text-right">Problems</th>
                      <th className="py-2 font-medium text-right">Syllabus Completion</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {monthlyReport.subjectBreakdown.map((row) => (
                      <tr key={row.subjectName} className="hover:bg-secondary/30">
                        <td className="py-2.5 pr-4 font-medium text-foreground">
                          <span className="inline-flex items-center gap-2">
                            <span
                              className="h-2 w-2 rounded-[2px]"
                              style={{ backgroundColor: row.color }}
                            />
                            {row.subjectName}
                          </span>
                        </td>
                        <td className="py-2.5 pr-4 text-right font-mono text-xs tabular-nums">
                          {row.hours}h
                        </td>
                        <td className="py-2.5 pr-4 text-right font-mono text-xs tabular-nums">
                          {row.problems}
                        </td>
                        <td className="py-2.5 text-right font-mono text-xs tabular-nums">
                          {row.completionPercentage}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}
      </section>
    </div>
  );
}
