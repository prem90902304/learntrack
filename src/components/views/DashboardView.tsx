import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Area,
  AreaChart,
} from 'recharts';
import { ArrowRight, BookOpenCheck, BrainCircuit, CalendarDays, Clock3, Code2, Database, Layers3, Plus, Target } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card.tsx';
import { Button } from '@/src/components/ui/button.tsx';
import { ProgressBar } from '@/src/components/ui/switch-progress.tsx';
import { ActivityHeatmap } from '@/src/components/ActivityHeatmap.tsx';
import { GoalDeadline } from '@/src/components/GoalDeadline.tsx';
import {
  formatDisplayDate,
  formatDuration,
  formatHoursDecimal,
  getStatusColorClass,
} from '@/src/lib/utils.ts';
import type { AppBootstrapData, NavSection } from '@/src/shared/types.ts';

interface DashboardViewProps {
  data: AppBootstrapData;
  onLogSession: (date?: string) => void;
  onNavigate: (section: NavSection) => void;
  onSeedTopics: () => Promise<void>;
  seedingTopics: boolean;
}

export function DashboardView({
  data,
  onLogSession,
  onNavigate,
  onSeedTopics,
  seedingTopics,
}: DashboardViewProps) {
  const { stats, weeklyChart, monthlyChart, subjectDistribution, heatmap, sessions, todayDate, goals, studyPlan } = data;

  const recentSessions = sessions.slice(0, 6);
  const todaySessions = sessions.filter((s) => s.sessionDate === todayDate);
  const remainingMinutes = Math.max(0, stats.dailyStudyTargetMinutes - stats.todayStudyMinutes);
  const remainingProblems = Math.max(0, stats.dailyProblemsTarget - stats.todayProblemsSolved);
  const studyGoalPct =
    stats.dailyStudyTargetMinutes > 0
      ? Math.min(100, Math.round((stats.todayStudyMinutes / stats.dailyStudyTargetMinutes) * 100))
      : 0;
  const problemGoalPct =
    stats.dailyProblemsTarget > 0
      ? Math.min(100, Math.round((stats.todayProblemsSolved / stats.dailyProblemsTarget) * 100))
      : 0;

  const activeGoals = goals.filter((g) => g.status === 'Active').slice(0, 3);
  const timelineGoals = goals
    .filter((g) => g.status === 'Active')
    .sort((a, b) => (a.deadline ?? '9999-12-31').localeCompare(b.deadline ?? '9999-12-31'))
    .slice(0, 5);
  const timelineColors = ['#8b5cf6', '#3b82f6', '#14b8a6', '#f59e0b', '#ec4899'];
  const activeStudyPlan = studyPlan.filter((block) => block.active);
  const plannedMinutes = activeStudyPlan.reduce((total, block) => total + block.durationMinutes, 0);
  const planColors = ['bg-blue-500', 'bg-amber-500', 'bg-violet-500', 'bg-emerald-500', 'bg-rose-500'];

  const tooltipStyle = {
    backgroundColor: 'var(--popover)',
    border: '1px solid var(--border)',
    borderRadius: '8px',
    fontSize: '12px',
    color: 'var(--foreground)',
  };

  return (
    <div className="space-y-6">
      {/* Compact quick-start guidance if workspace is brand new */}
      {stats.totalLearningDays === 0 && stats.totalTopics === 0 && (
        <Card className="bg-accent/35 border-primary/25">
          <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 max-w-xl">
              <h2 className="font-display text-base font-semibold text-foreground">
                Your workspace is ready with 11 default placement-prep subjects
              </h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Log your first study session to start tracking streaks and charts, or load starter
                syllabus topics across Java, DSA, SQL, OS, CN, DBMS, Aptitude, and more.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button variant="outline" size="sm" onClick={onSeedTopics} disabled={seedingTopics}>
                {seedingTopics ? 'Loading Syllabus...' : 'Load Starter Topics'}
              </Button>
              <Button size="sm" onClick={() => onLogSession(todayDate)}>
                <Plus className="h-3.5 w-3.5" />
                Log First Session
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="border-primary/20 bg-gradient-to-br from-primary/8 via-card to-card">
        <CardHeader className="flex flex-row items-start justify-between gap-4 pb-3">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <BookOpenCheck className="h-4 w-4" />
            </div>
            <div>
              <CardTitle>Today’s placement prep</CardTitle>
              <CardDescription className="mt-1">
                Your saved daily routine for interview readiness.
              </CardDescription>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-background/70 px-2.5 py-1 text-xs font-medium text-muted-foreground">
            <Clock3 className="h-3.5 w-3.5" />
            {Math.floor(plannedMinutes / 60)}h {plannedMinutes % 60 ? `${plannedMinutes % 60}m` : ''}
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
            {activeStudyPlan.map((block, index) => (
              <div key={block.id} className="rounded-lg border border-border/70 bg-background/55 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2 text-xs font-semibold text-foreground">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${planColors[index % planColors.length]}`} />
                    <span className="truncate">{block.title}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[11px] text-primary">{block.durationMinutes} min</span>
                </div>
                <p className="mt-1.5 pl-4 text-[11px] leading-relaxed text-muted-foreground">
                  {block.description}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* KPI Statistics Row — 7 metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Learning Days</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {stats.totalLearningDays}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
            {stats.monthlyConsistencyPercentage}% this month
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Current Streak</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {stats.currentStreak}d
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {stats.currentStreak > 0 ? 'Consecutive days' : 'Log today to start'}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Longest Streak</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {stats.longestStreak}d
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">Historical best</p>
        </Card>

        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Study Hours</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {stats.totalStudyHours}h
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
            {formatDuration(stats.totalStudyMinutes)}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Topics Done</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {stats.totalTopicsCompleted}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
            of {stats.totalTopics} tracked
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Problems Solved</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {stats.totalProblemsSolved}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
            {stats.todayProblemsSolved} today
          </p>
        </Card>

        <Card className="p-4 col-span-2 md:col-span-2 xl:col-span-1">
          <p className="text-xs text-muted-foreground">Overall Progress</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {stats.overallProgressPercentage}%
          </p>
          <ProgressBar value={stats.overallProgressPercentage} className="mt-2" />
        </Card>
      </div>

      {/* Main charts row: Weekly + Today's Overview */}
      <div className="grid lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-8">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <div>
              <CardTitle>Weekly Study Hours</CardTitle>
              <CardDescription>Daily hours logged over the last 7 days</CardDescription>
            </div>
            <div className="text-right font-mono text-xs text-muted-foreground tabular-nums">
              {formatHoursDecimal(weeklyChart.reduce((acc, p) => acc + p.minutes, 0))} total
            </div>
          </CardHeader>
          <CardContent className="pt-2">
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyChart} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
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
                    unit="h"
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    cursor={{ fill: 'var(--secondary)', opacity: 0.45 }}
                    formatter={(value: unknown) => [`${Number(value)} hrs`, 'Study Time']}
                    labelFormatter={(_label, payload) => {
                      const d = payload?.[0]?.payload?.date;
                      return d ? formatDisplayDate(d, 'EEE, MMM d') : '';
                    }}
                  />
                  <Bar
                    dataKey="hours"
                    fill="var(--primary)"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={42}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Today's Overview */}
        <Card className="lg:col-span-4 flex flex-col">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Today&apos;s Overview</CardTitle>
              <span className="text-xs font-mono text-muted-foreground">
                {formatDisplayDate(todayDate, 'MMM d')}
              </span>
            </div>
            <CardDescription>Daily targets and remaining activity</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col justify-between gap-5 pt-2">
            <div className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Study time target</span>
                  <span className="font-mono tabular-nums text-foreground">
                    {formatDuration(stats.todayStudyMinutes)} /{' '}
                    {formatDuration(stats.dailyStudyTargetMinutes)}
                  </span>
                </div>
                <ProgressBar value={studyGoalPct} />
                <p className="text-[11px] text-muted-foreground">
                  {remainingMinutes === 0
                    ? 'Daily study target reached.'
                    : `${formatDuration(remainingMinutes)} remaining today.`}
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Coding problems target</span>
                  <span className="font-mono tabular-nums text-foreground">
                    {stats.todayProblemsSolved} / {stats.dailyProblemsTarget}
                  </span>
                </div>
                <ProgressBar value={problemGoalPct} color="#10B981" />
                <p className="text-[11px] text-muted-foreground">
                  {remainingProblems === 0
                    ? 'Daily problem target reached.'
                    : `${remainingProblems} problem${remainingProblems === 1 ? '' : 's'} remaining today.`}
                </p>
              </div>

              <div className="pt-3 border-t border-border space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Sessions logged today</span>
                  <span className="font-mono tabular-nums text-foreground">
                    {todaySessions.length}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Overdue revisions</span>
                  <button
                    type="button"
                    onClick={() => onNavigate('revisions')}
                    className={`font-mono tabular-nums hover:underline cursor-pointer ${
                      stats.overdueRevisionsCount > 0
                        ? 'text-rose-600 dark:text-rose-400 font-medium'
                        : 'text-foreground'
                    }`}
                  >
                    {stats.overdueRevisionsCount}
                  </button>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Upcoming revisions</span>
                  <span className="font-mono tabular-nums text-foreground">
                    {stats.upcomingRevisionsCount}
                  </span>
                </div>
              </div>
            </div>

            <Button className="w-full" size="sm" onClick={() => onLogSession(todayDate)}>
              <Plus className="h-3.5 w-3.5" />
              Log Today&apos;s Session
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Second charts row: Monthly Activity + Subject Distribution */}
      <div className="grid lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-7">
          <CardHeader className="pb-2">
            <CardTitle>Monthly Learning Activity</CardTitle>
            <CardDescription>Study hours across the past 6 months</CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyChart} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="ltMonthlyFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="var(--primary)" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="month"
                    tick={{ fill: 'var(--chart-axis)', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: 'var(--chart-axis)', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    unit="h"
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value: unknown, name: unknown) => {
                      if (name === 'hours') return [`${Number(value)} hrs`, 'Study Time'];
                      return [String(value), String(name)];
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="hours"
                    stroke="var(--primary)"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#ltMonthlyFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="pb-2">
            <CardTitle>Subject Distribution</CardTitle>
            <CardDescription>Share of total study hours by subject</CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            {subjectDistribution.length === 0 ? (
              <div className="h-[240px] flex flex-col items-center justify-center text-center px-4">
                <p className="text-sm text-muted-foreground mb-3">
                  No subject activity recorded yet.
                </p>
                <Button variant="outline" size="sm" onClick={() => onLogSession(todayDate)}>
                  Log First Session
                </Button>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3 items-center">
                <div className="h-[210px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={subjectDistribution}
                        dataKey="minutes"
                        nameKey="name"
                        innerRadius={52}
                        outerRadius={80}
                        paddingAngle={2}
                        stroke="none"
                      >
                        {subjectDistribution.map((entry) => (
                          <Cell key={entry.subjectId} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={tooltipStyle}
                        formatter={(value: unknown) => [formatDuration(Number(value)), 'Logged']}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-2 max-h-[210px] overflow-y-auto pr-1">
                  {subjectDistribution.slice(0, 6).map((item) => (
                    <div
                      key={item.subjectId}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-2 w-2 rounded-[2px] shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="truncate text-foreground/90">{item.name}</span>
                      </div>
                      <span className="font-mono tabular-nums text-muted-foreground shrink-0">
                        {item.percentage}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Activity and Goal Timeline */}
      <div className="grid gap-4 lg:grid-cols-12 items-stretch">
      <Card className="min-w-0 lg:col-span-5">
        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/15 text-blue-500 ring-1 ring-inset ring-blue-500/20">
                <CalendarDays className="h-4 w-4" />
              </span>
              <div>
                <CardTitle>Daily Activity Heatmap</CardTitle>
                <CardDescription>Your learning consistency at a glance</CardDescription>
              </div>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={() => onNavigate('calendar')}>
            Calendar
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </CardHeader>
        <CardContent className="pt-2">
          <ActivityHeatmap days={heatmap} onSelectDate={(date) => onLogSession(date)} />
        </CardContent>
      </Card>
      <Card className="min-w-0 lg:col-span-7">
        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-500/15 text-violet-500 ring-1 ring-inset ring-violet-500/20">
                <Target className="h-4 w-4" />
              </span>
              <div>
                <CardTitle>Goal Timeline</CardTitle>
                <CardDescription>Upcoming deadlines and progress</CardDescription>
              </div>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={() => onNavigate('goals')}>
            Goals
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </CardHeader>
        <CardContent className="pt-2">
          {timelineGoals.length === 0 ? (
            <div className="flex min-h-[150px] flex-col items-center justify-center gap-2 text-center">
              <p className="text-sm text-muted-foreground">No active goals yet.</p>
              <Button variant="outline" size="sm" onClick={() => onNavigate('goals')}>Create a goal</Button>
            </div>
          ) : (
            <div className="space-y-3">
              {timelineGoals.map((goal, index) => {
                const color = timelineColors[index % timelineColors.length];
                const GoalIcon = /database|sql/i.test(goal.title)
                  ? Database
                  : goal.category === 'Topic Completion' || goal.category === 'Subject Hours'
                    ? Layers3
                    : goal.category === 'Daily Problems' || goal.category === 'Problem Solving'
                      ? BrainCircuit
                      : goal.category === 'Custom'
                        ? Target
                        : Code2;
                return (
                  <div key={goal.id} className="relative pl-5">
                    {index < timelineGoals.length - 1 && (
                      <span
                        className="absolute left-[5px] top-3 h-[calc(100%+0.75rem)] w-px"
                        style={{ backgroundColor: `${color}45` }}
                      />
                    )}
                    <span
                      className="absolute left-0 top-1 h-[11px] w-[11px] rounded-full border-2"
                      style={{
                        borderColor: color,
                        backgroundColor: `${color}25`,
                        boxShadow: `0 0 10px ${color}35`,
                      }}
                    />
                    <div className="flex gap-3 rounded-xl border border-border/70 bg-background/45 p-2.5 shadow-sm">
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset"
                        style={{ color, backgroundColor: `${color}16`, boxShadow: `inset 0 0 0 1px ${color}25` }}
                      >
                        <GoalIcon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-foreground">{goal.title}</p>
                            <p className="text-[11px] text-muted-foreground">
                              {goal.deadline ? <GoalDeadline deadline={goal.deadline} /> : 'No deadline set'}
                            </p>
                          </div>
                          <span
                            className="shrink-0 rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums"
                            style={{ color, backgroundColor: `${color}18` }}
                          >
                            {goal.completionPercentage}%
                          </span>
                        </div>
                        <ProgressBar value={goal.completionPercentage} color={color} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
      </div>

      {/* Recent Activity + Active Goals */}
      <div className="grid lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-8">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <div>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>Latest logged learning sessions</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('daily-learning')}>
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="pt-1">
            {recentSessions.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground">
                No learning sessions yet. Log a session to build your history.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs text-muted-foreground">
                      <th className="py-2 pr-3 font-medium">Date</th>
                      <th className="py-2 pr-3 font-medium">Subject</th>
                      <th className="py-2 pr-3 font-medium">Topic</th>
                      <th className="py-2 pr-3 font-medium text-right">Duration</th>
                      <th className="py-2 font-medium text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {recentSessions.map((s) => (
                      <tr key={s.id} className="hover:bg-secondary/35 transition-colors">
                        <td className="py-2.5 pr-3 font-mono text-xs text-muted-foreground whitespace-nowrap tabular-nums">
                          {formatDisplayDate(s.sessionDate, 'MMM d')}
                        </td>
                        <td className="py-2.5 pr-3 text-xs text-foreground/85 whitespace-nowrap">
                          {s.subjectName}
                        </td>
                        <td className="py-2.5 pr-3 text-sm font-medium text-foreground max-w-[240px] truncate">
                          {s.topicName}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono text-xs text-muted-foreground whitespace-nowrap tabular-nums">
                          {formatDuration(s.durationMinutes)}
                        </td>
                        <td
                          className={`py-2.5 text-right text-xs font-medium whitespace-nowrap ${getStatusColorClass(
                            s.status,
                          )}`}
                        >
                          {s.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <div>
              <CardTitle>Active Goals</CardTitle>
              <CardDescription>Progress toward your targets</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('goals')}>
              Manage
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="pt-2 space-y-4">
            {activeGoals.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm text-muted-foreground mb-3">
                  Set daily or placement-prep targets to track automatically.
                </p>
                <Button variant="outline" size="sm" onClick={() => onNavigate('goals')}>
                  Create a Goal
                </Button>
              </div>
            ) : (
              activeGoals.map((goal) => (
                <div key={goal.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-foreground truncate">{goal.title}</span>
                    <span className="font-mono tabular-nums text-muted-foreground shrink-0">
                      {goal.completionPercentage}%
                    </span>
                  </div>
                  <ProgressBar value={goal.completionPercentage} />
                  <p className="text-[11px] text-muted-foreground font-mono tabular-nums">
                    {goal.computedValue} / {goal.targetValue} {goal.unit}
                  </p>
                  {goal.deadline && <p className="text-[11px]"><GoalDeadline deadline={goal.deadline} /></p>}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
