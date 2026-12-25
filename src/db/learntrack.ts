import { and, asc, desc, eq, inArray, ne, sql } from 'drizzle-orm';
import { addDays, differenceInCalendarDays, format, isValid, parseISO, startOfMonth, subDays, subMonths } from 'date-fns';
import { db } from './index.ts';
import {
  goals,
  learningSessions,
  revisionLogs,
  revisions,
  subjects,
  studyPlanBlocks,
  topics,
  users,
} from './schema.ts';
import {
  DEFAULT_SUBJECTS,
  DEFAULT_STUDY_PLAN,
  type AppBootstrapData,
  type DashboardStats,
  type GoalCategory,
  type GoalRecord,
  type GoalStatus,
  type GoalUnit,
  type HeatmapDay,
  type LearningSessionRecord,
  type MonthlyActivityPoint,
  type MonthlyReport,
  type RevisionLogRecord,
  type RevisionRecord,
  type SubjectDistributionPoint,
  type SubjectRecord,
  type StudyPlanBlockRecord,
  type TopicRecord,
  type UserProfile,
  type WeeklyReport,
  type WeeklyStudyPoint,
} from '../shared/types.ts';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isValidCalendarDate(input: string): boolean {
  if (!DATE_REGEX.test(input)) return false;
  const parsed = parseISO(input);
  return isValid(parsed) && format(parsed, 'yyyy-MM-dd') === input;
}

export function normalizeTodayDate(input?: string): string {
  if (input && isValidCalendarDate(input)) {
    return input;
  }
  return new Date().toISOString().slice(0, 10);
}

function wrapDbError(context: string, error: unknown): Error {
  console.error(`Database error [${context}]:`, error);
  return new Error('A database error occurred. Please try again.', { cause: error });
}

export async function getOrCreateUser(uid: string, email: string, displayName?: string) {
  try {
    const cleanName = displayName?.trim() || email.split('@')[0] || 'Learner';
    const [existing] = await db.select().from(users).where(eq(users.uid, uid)).limit(1);

    if (existing) {
      if (existing.email !== email || (!existing.displayName && cleanName)) {
        const [updated] = await db
          .update(users)
          .set({
            email,
            displayName: existing.displayName || cleanName,
          })
          .where(eq(users.id, existing.id))
          .returning();
        return updated;
      }
      return existing;
    }

    const [created] = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: cleanName,
        dailyStudyTargetMinutes: 180,
        dailyProblemsTarget: 5,
        themePreference: 'dark',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning();

    await ensureDefaultSubjects(created.id);
    return created;
  } catch (error) {
    throw wrapDbError('getOrCreateUser', error);
  }
}

export async function ensureDefaultSubjects(userId: number) {
  try {
    const existing = await db
      .select({ id: subjects.id })
      .from(subjects)
      .where(eq(subjects.userId, userId))
      .limit(1);

    if (existing.length > 0) return;

    await db
      .insert(subjects)
      .values(
        DEFAULT_SUBJECTS.map((s) => ({
          userId,
          name: s.name,
          description: s.description,
          color: s.color,
          isDefault: true,
        })),
      )
      .onConflictDoNothing();
  } catch (error) {
    throw wrapDbError('ensureDefaultSubjects', error);
  }
}

export async function ensureDefaultStudyPlan(userId: number) {
  try {
    const existing = await db
      .select({ id: studyPlanBlocks.id })
      .from(studyPlanBlocks)
      .where(eq(studyPlanBlocks.userId, userId))
      .limit(1);
    if (existing.length > 0) return;

    await db
      .insert(studyPlanBlocks)
      .values(DEFAULT_STUDY_PLAN.map((block) => ({ userId, ...block })))
      .onConflictDoNothing();
  } catch (error) {
    throw wrapDbError('ensureDefaultStudyPlan', error);
  }
}

export async function recomputeLearningDayNumbers(userId: number) {
  try {
    await db.transaction(async (tx) => {
      const rows = await tx
        .select({
          id: learningSessions.id,
          sessionDate: learningSessions.sessionDate,
        })
        .from(learningSessions)
        .where(eq(learningSessions.userId, userId))
        .orderBy(asc(learningSessions.sessionDate), asc(learningSessions.id));

      const dateToDay = new Map<string, number>();
      let dayCounter = 0;

      for (const row of rows) {
        if (!dateToDay.has(row.sessionDate)) {
          dayCounter += 1;
          dateToDay.set(row.sessionDate, dayCounter);
        }
      }

      for (const [dateStr, dayNum] of dateToDay.entries()) {
        await tx
          .update(learningSessions)
          .set({ learningDayNumber: dayNum })
          .where(
            and(eq(learningSessions.userId, userId), eq(learningSessions.sessionDate, dateStr)),
          );
      }
    });
  } catch (error) {
    throw wrapDbError('recomputeLearningDayNumbers', error);
  }
}

export function computeStreaks(distinctActiveDatesAsc: string[], todayDate: string) {
  const uniqueSorted = Array.from(
    new Set(distinctActiveDatesAsc.filter((d) => isValidCalendarDate(d) && d <= todayDate)),
  ).sort();

  if (uniqueSorted.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  let longestStreak = 1;
  let running = 1;
  for (let i = 1; i < uniqueSorted.length; i++) {
    const gap = differenceInCalendarDays(parseISO(uniqueSorted[i]), parseISO(uniqueSorted[i - 1]));
    if (gap === 1) {
      running += 1;
      if (running > longestStreak) longestStreak = running;
    } else if (gap > 1) {
      running = 1;
    }
  }

  const activeSet = new Set(uniqueSorted);
  let currentStreak = 0;
  let cursor = parseISO(todayDate);

  // Count consecutive days ending today, or ending yesterday if nothing logged yet today.
  if (!activeSet.has(todayDate)) {
    const yesterdayStr = format(subDays(cursor, 1), 'yyyy-MM-dd');
    if (activeSet.has(yesterdayStr)) {
      cursor = subDays(cursor, 1);
    } else {
      return { currentStreak: 0, longestStreak };
    }
  }

  while (true) {
    const key = format(cursor, 'yyyy-MM-dd');
    if (activeSet.has(key)) {
      currentStreak += 1;
      cursor = subDays(cursor, 1);
    } else {
      break;
    }
  }

  return { currentStreak, longestStreak };
}

function toHours(minutes: number): number {
  return Math.round((minutes / 60) * 10) / 10;
}

export async function getBootstrapData(
  userId: number,
  todayInput?: string,
): Promise<AppBootstrapData> {
  try {
    const todayDate = normalizeTodayDate(todayInput);
    await ensureDefaultSubjects(userId);
    await ensureDefaultStudyPlan(userId);

    const [userRows, subjectRows, topicRows, sessionRows, revisionRows, logRows, goalRows, planRows] =
      await Promise.all([
        db.select().from(users).where(eq(users.id, userId)).limit(1),
        db
          .select()
          .from(subjects)
          .where(eq(subjects.userId, userId))
          .orderBy(asc(subjects.id)),
        db
          .select()
          .from(topics)
          .where(eq(topics.userId, userId))
          .orderBy(asc(topics.subjectId), asc(topics.id)),
        db
          .select()
          .from(learningSessions)
          .where(eq(learningSessions.userId, userId))
          .orderBy(desc(learningSessions.sessionDate), desc(learningSessions.startTime), desc(learningSessions.id)),
        db
          .select()
          .from(revisions)
          .where(eq(revisions.userId, userId))
          .orderBy(asc(revisions.scheduledDate), desc(revisions.id)),
        db
          .select()
          .from(revisionLogs)
          .where(eq(revisionLogs.userId, userId))
          .orderBy(desc(revisionLogs.revisedDate), desc(revisionLogs.id)),
        db
          .select()
          .from(goals)
          .where(eq(goals.userId, userId))
          .orderBy(desc(goals.id)),
        db
          .select()
          .from(studyPlanBlocks)
          .where(eq(studyPlanBlocks.userId, userId))
          .orderBy(asc(studyPlanBlocks.sortOrder), asc(studyPlanBlocks.id)),
      ]);

    const userRow = userRows[0];
    if (!userRow) {
      throw new Error('User record not found.');
    }

    const profile: UserProfile = {
      id: userRow.id,
      uid: userRow.uid,
      email: userRow.email,
      displayName: userRow.displayName || userRow.email.split('@')[0] || 'Learner',
      dailyStudyTargetMinutes: userRow.dailyStudyTargetMinutes,
      dailyProblemsTarget: userRow.dailyProblemsTarget,
      themePreference: userRow.themePreference === 'light' ? 'light' : 'dark',
      createdAt: userRow.createdAt.toISOString(),
    };

    const subjectMap = new Map(subjectRows.map((s) => [s.id, s]));

    // Build enriched topic records
    const topicRecords: TopicRecord[] = topicRows.map((t) => {
      const subj = subjectMap.get(t.subjectId);
      return {
        id: t.id,
        subjectId: t.subjectId,
        subjectName: subj?.name || 'General',
        subjectColor: subj?.color || '#5B7CFA',
        name: t.name,
        status: t.status as TopicRecord['status'],
        difficulty: t.difficulty as TopicRecord['difficulty'],
        understanding: t.understanding as TopicRecord['understanding'],
        notes: t.notes || '',
        completedAt: t.completedAt,
        createdAt: t.createdAt.toISOString(),
        updatedAt: t.updatedAt.toISOString(),
      };
    });

    // Build enriched session records
    const sessionRecords: LearningSessionRecord[] = sessionRows.map((s) => {
      const subj = subjectMap.get(s.subjectId);
      return {
        id: s.id,
        subjectId: s.subjectId,
        subjectName: subj?.name || 'General',
        subjectColor: subj?.color || '#5B7CFA',
        topicId: s.topicId,
        planBlockId: s.planBlockId,
        sessionDate: s.sessionDate,
        learningDayNumber: s.learningDayNumber,
        topicName: s.topicName,
        subtopics: s.subtopics || '',
        description: s.description || '',
        startTime: s.startTime || '09:00',
        durationMinutes: s.durationMinutes,
        problemsSolved: s.problemsSolved,
        difficulty: s.difficulty as LearningSessionRecord['difficulty'],
        understanding: s.understanding as LearningSessionRecord['understanding'],
        status: s.status as LearningSessionRecord['status'],
        personalNotes: s.personalNotes || '',
        improvementNotes: s.improvementNotes || '',
        createdAt: s.createdAt.toISOString(),
        updatedAt: s.updatedAt.toISOString(),
      };
    });

    // Build enriched subject aggregates
    const subjectStatsMap = new Map<
      number,
      {
        totalTopics: number;
        completedTopics: number;
        inProgressTopics: number;
        pendingTopics: number;
        revisionTopics: number;
        totalMinutes: number;
        totalProblems: number;
        sessionCount: number;
      }
    >();

    for (const s of subjectRows) {
      subjectStatsMap.set(s.id, {
        totalTopics: 0,
        completedTopics: 0,
        inProgressTopics: 0,
        pendingTopics: 0,
        revisionTopics: 0,
        totalMinutes: 0,
        totalProblems: 0,
        sessionCount: 0,
      });
    }

    for (const t of topicRecords) {
      const st = subjectStatsMap.get(t.subjectId);
      if (!st) continue;
      st.totalTopics += 1;
      if (t.status === 'Completed') st.completedTopics += 1;
      else if (t.status === 'In Progress') {
        st.inProgressTopics += 1;
        st.pendingTopics += 1;
      } else if (t.status === 'Needs Revision') {
        st.revisionTopics += 1;
        st.pendingTopics += 1;
      } else {
        st.pendingTopics += 1;
      }
    }

    for (const s of sessionRecords) {
      if (s.sessionDate > todayDate) continue;
      const st = subjectStatsMap.get(s.subjectId);
      if (!st) continue;
      st.totalMinutes += s.durationMinutes;
      st.totalProblems += s.problemsSolved;
      st.sessionCount += 1;
    }

    const subjectRecords: SubjectRecord[] = subjectRows.map((s) => {
      const st = subjectStatsMap.get(s.id)!;
      const completionPercentage =
        st.totalTopics > 0 ? Math.round((st.completedTopics / st.totalTopics) * 100) : 0;
      return {
        id: s.id,
        name: s.name,
        description: s.description || '',
        color: s.color,
        isDefault: s.isDefault,
        totalTopics: st.totalTopics,
        completedTopics: st.completedTopics,
        inProgressTopics: st.inProgressTopics,
        pendingTopics: st.pendingTopics,
        revisionTopics: st.revisionTopics,
        completionPercentage,
        totalMinutes: st.totalMinutes,
        totalProblems: st.totalProblems,
        sessionCount: st.sessionCount,
        createdAt: s.createdAt.toISOString(),
      };
    });

    // Build revision logs grouped by revisionId
    const logsByRevision = new Map<number, RevisionLogRecord[]>();
    for (const l of logRows) {
      const arr = logsByRevision.get(l.revisionId) || [];
      arr.push({
        id: l.id,
        revisionId: l.revisionId,
        revisedDate: l.revisedDate,
        confidence: l.confidence as RevisionLogRecord['confidence'],
        notes: l.notes || '',
        createdAt: l.createdAt.toISOString(),
      });
      logsByRevision.set(l.revisionId, arr);
    }

    const revisionRecords: RevisionRecord[] = revisionRows.map((r) => {
      const subj = subjectMap.get(r.subjectId);
      const isOverdue = r.status === 'Pending' && r.scheduledDate < todayDate;
      return {
        id: r.id,
        subjectId: r.subjectId,
        subjectName: subj?.name || 'General',
        subjectColor: subj?.color || '#5B7CFA',
        topicId: r.topicId,
        topicName: r.topicName,
        scheduledDate: r.scheduledDate,
        status: r.status as RevisionRecord['status'],
        revisionCount: r.revisionCount,
        lastRevisedDate: r.lastRevisedDate,
        notes: r.notes || '',
        createdAt: r.createdAt.toISOString(),
        isOverdue,
        logs: logsByRevision.get(r.id) || [],
      };
    });

    // Past-and-today sessions for accurate stats (no future dates counted)
    const eligibleSessions = sessionRecords.filter((s) => s.sessionDate <= todayDate);
    const activeDatesSet = new Set(eligibleSessions.map((s) => s.sessionDate));
    const distinctActiveDatesAsc = Array.from(activeDatesSet).sort();

    const { currentStreak, longestStreak } = computeStreaks(distinctActiveDatesAsc, todayDate);

    const totalStudyMinutes = eligibleSessions.reduce((acc, s) => acc + s.durationMinutes, 0);
    const totalProblemsSolved = eligibleSessions.reduce((acc, s) => acc + s.problemsSolved, 0);
    const totalTopics = topicRecords.length;
    const totalTopicsCompleted = topicRecords.filter((t) => t.status === 'Completed').length;
    const overallProgressPercentage =
      totalTopics > 0 ? Math.round((totalTopicsCompleted / totalTopics) * 100) : 0;

    // Today stats
    const todaySessions = sessionRecords.filter((s) => s.sessionDate === todayDate);
    const todayStudyMinutes = todaySessions.reduce((acc, s) => acc + s.durationMinutes, 0);
    const todayProblemsSolved = todaySessions.reduce((acc, s) => acc + s.problemsSolved, 0);

    // Current month consistency
    const currentMonthKey = todayDate.slice(0, 7);
    const elapsedDaysThisMonth = Math.max(1, Number(todayDate.slice(8, 10)));
    const activeDaysThisMonth = distinctActiveDatesAsc.filter((d) =>
      d.startsWith(currentMonthKey),
    ).length;
    const totalInactiveDaysThisMonth = Math.max(0, elapsedDaysThisMonth - activeDaysThisMonth);
    const monthlyConsistencyPercentage = Math.round(
      (activeDaysThisMonth / elapsedDaysThisMonth) * 100,
    );

    const overdueRevisionsCount = revisionRecords.filter((r) => r.isOverdue).length;
    const upcomingRevisionsCount = revisionRecords.filter(
      (r) => r.status === 'Pending' && r.scheduledDate >= todayDate,
    ).length;

    const stats: DashboardStats = {
      totalLearningDays: distinctActiveDatesAsc.length,
      currentStreak,
      longestStreak,
      totalStudyMinutes,
      totalStudyHours: toHours(totalStudyMinutes),
      totalTopics,
      totalTopicsCompleted,
      totalProblemsSolved,
      overallProgressPercentage,
      totalInactiveDaysThisMonth,
      monthlyConsistencyPercentage,
      overdueRevisionsCount,
      upcomingRevisionsCount,
      todayStudyMinutes,
      todayProblemsSolved,
      todaySessionsCount: todaySessions.length,
      dailyStudyTargetMinutes: profile.dailyStudyTargetMinutes,
      dailyProblemsTarget: profile.dailyProblemsTarget,
    };

    // Map daily aggregates
    const dayAggMap = new Map<string, { minutes: number; problems: number; sessions: number }>();
    for (const s of eligibleSessions) {
      const prev = dayAggMap.get(s.sessionDate) || { minutes: 0, problems: 0, sessions: 0 };
      prev.minutes += s.durationMinutes;
      prev.problems += s.problemsSolved;
      prev.sessions += 1;
      dayAggMap.set(s.sessionDate, prev);
    }

    // Weekly study hours chart (last 7 days ending today)
    const todayObj = parseISO(todayDate);
    const weeklyChart: WeeklyStudyPoint[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = subDays(todayObj, i);
      const dateStr = format(d, 'yyyy-MM-dd');
      const agg = dayAggMap.get(dateStr) || { minutes: 0, problems: 0, sessions: 0 };
      weeklyChart.push({
        date: dateStr,
        label: format(d, 'EEE'),
        minutes: agg.minutes,
        hours: toHours(agg.minutes),
        problems: agg.problems,
        sessions: agg.sessions,
      });
    }

    // Monthly activity chart (last 6 months ending current month)
    const monthlyChart: MonthlyActivityPoint[] = [];
    for (let m = 5; m >= 0; m--) {
      const d = new Date(todayObj.getFullYear(), todayObj.getMonth() - m, 1);
      const mKey = format(d, 'yyyy-MM');
      const mLabel = format(d, 'MMM yy');
      const mSessions = eligibleSessions.filter((s) => s.sessionDate.startsWith(mKey));
      const mMinutes = mSessions.reduce((acc, s) => acc + s.durationMinutes, 0);
      const mProblems = mSessions.reduce((acc, s) => acc + s.problemsSolved, 0);
      const mActiveDays = new Set(mSessions.map((s) => s.sessionDate)).size;
      const mTopicsCompleted = topicRecords.filter(
        (t) =>
          t.status === 'Completed' &&
          t.completedAt &&
          t.completedAt <= todayDate &&
          t.completedAt.startsWith(mKey),
      ).length;
      monthlyChart.push({
        month: mLabel,
        hours: toHours(mMinutes),
        minutes: mMinutes,
        activeDays: mActiveDays,
        problems: mProblems,
        topicsCompleted: mTopicsCompleted,
      });
    }

    // Subject distribution
    const subjectDistribution: SubjectDistributionPoint[] = subjectRecords
      .filter((s) => s.totalMinutes > 0 || s.totalProblems > 0)
      .map((s) => ({
        subjectId: s.id,
        name: s.name,
        color: s.color,
        minutes: s.totalMinutes,
        hours: toHours(s.totalMinutes),
        sessions: s.sessionCount,
        problems: s.totalProblems,
        percentage:
          totalStudyMinutes > 0 ? Math.round((s.totalMinutes / totalStudyMinutes) * 100) : 0,
      }))
      .sort((a, b) => b.minutes - a.minutes);

    // Heatmap (last 12 months ending on todayDate; dashboard controls the visible range)
    const heatmap: HeatmapDay[] = [];
    const heatmapStart = subMonths(startOfMonth(todayObj), 11);
    for (let d = heatmapStart; d <= todayObj; d = addDays(d, 1)) {
      const dateStr = format(d, 'yyyy-MM-dd');
      const agg = dayAggMap.get(dateStr) || { minutes: 0, problems: 0, sessions: 0 };
      let level: HeatmapDay['level'] = 0;
      if (agg.minutes > 0 && agg.minutes < 45) level = 1;
      else if (agg.minutes >= 45 && agg.minutes < 105) level = 2;
      else if (agg.minutes >= 105 && agg.minutes < 180) level = 3;
      else if (agg.minutes >= 180) level = 4;
      heatmap.push({
        date: dateStr,
        minutes: agg.minutes,
        sessions: agg.sessions,
        problems: agg.problems,
        level,
      });
    }

    // Weekly report (last 7 days vs previous 7 days)
    const weekStart = format(subDays(todayObj, 6), 'yyyy-MM-dd');
    const prevWeekEnd = format(subDays(todayObj, 7), 'yyyy-MM-dd');
    const prevWeekStart = format(subDays(todayObj, 13), 'yyyy-MM-dd');

    const thisWeekSessions = eligibleSessions.filter(
      (s) => s.sessionDate >= weekStart && s.sessionDate <= todayDate,
    );
    const prevWeekSessions = eligibleSessions.filter(
      (s) => s.sessionDate >= prevWeekStart && s.sessionDate <= prevWeekEnd,
    );

    const thisWeekMinutes = thisWeekSessions.reduce((acc, s) => acc + s.durationMinutes, 0);
    const prevWeekMinutes = prevWeekSessions.reduce((acc, s) => acc + s.durationMinutes, 0);
    const thisWeekProblems = thisWeekSessions.reduce((acc, s) => acc + s.problemsSolved, 0);
    const prevWeekProblems = prevWeekSessions.reduce((acc, s) => acc + s.problemsSolved, 0);
    const thisWeekTopicsCompleted = topicRecords.filter(
      (t) =>
        t.status === 'Completed' &&
        t.completedAt &&
        t.completedAt >= weekStart &&
        t.completedAt <= todayDate,
    ).length;
    const prevWeekTopicsCompleted = topicRecords.filter(
      (t) =>
        t.status === 'Completed' &&
        t.completedAt &&
        t.completedAt >= prevWeekStart &&
        t.completedAt <= prevWeekEnd,
    ).length;

    const weekSubjMap = new Map<
      number,
      { subjectName: string; color: string; minutes: number; problems: number; sessions: number }
    >();
    for (const s of thisWeekSessions) {
      const prev = weekSubjMap.get(s.subjectId) || {
        subjectName: s.subjectName,
        color: s.subjectColor,
        minutes: 0,
        problems: 0,
        sessions: 0,
      };
      prev.minutes += s.durationMinutes;
      prev.problems += s.problemsSolved;
      prev.sessions += 1;
      weekSubjMap.set(s.subjectId, prev);
    }

    const hoursDeltaPercent =
      prevWeekMinutes > 0
        ? Math.round(((thisWeekMinutes - prevWeekMinutes) / prevWeekMinutes) * 100)
        : thisWeekMinutes > 0
          ? 100
          : 0;
    const problemsDeltaPercent =
      prevWeekProblems > 0
        ? Math.round(((thisWeekProblems - prevWeekProblems) / prevWeekProblems) * 100)
        : thisWeekProblems > 0
          ? 100
          : 0;

    const weeklyReport: WeeklyReport = {
      startDate: weekStart,
      endDate: todayDate,
      activeDays: new Set(thisWeekSessions.map((s) => s.sessionDate)).size,
      totalMinutes: thisWeekMinutes,
      totalHours: toHours(thisWeekMinutes),
      topicsCompleted: thisWeekTopicsCompleted,
      problemsSolved: thisWeekProblems,
      prevWeekHours: toHours(prevWeekMinutes),
      prevWeekActiveDays: new Set(prevWeekSessions.map((s) => s.sessionDate)).size,
      prevWeekProblems,
      prevWeekTopicsCompleted,
      hoursDeltaPercent,
      problemsDeltaPercent,
      subjectPerformance: Array.from(weekSubjMap.values())
        .map((v) => ({ ...v, hours: toHours(v.minutes) }))
        .sort((a, b) => b.minutes - a.minutes),
      dailyBreakdown: weeklyChart,
    };

    // Monthly report
    const monthSessions = eligibleSessions.filter((s) => s.sessionDate.startsWith(currentMonthKey));
    const monthMinutes = monthSessions.reduce((acc, s) => acc + s.durationMinutes, 0);
    const monthProblems = monthSessions.reduce((acc, s) => acc + s.problemsSolved, 0);
    const monthTopicsCompleted = topicRecords.filter(
      (t) =>
        t.status === 'Completed' &&
        t.completedAt &&
        t.completedAt <= todayDate &&
        t.completedAt.startsWith(currentMonthKey),
    ).length;

    const monthSubjMinutes = new Map<number, { minutes: number; problems: number }>();
    for (const s of monthSessions) {
      const prev = monthSubjMinutes.get(s.subjectId) || { minutes: 0, problems: 0 };
      prev.minutes += s.durationMinutes;
      prev.problems += s.problemsSolved;
      monthSubjMinutes.set(s.subjectId, prev);
    }

    const achievements: string[] = [];
    if (currentStreak >= 3) achievements.push(`Maintained a ${currentStreak}-day active learning streak`);
    if (monthHours(monthMinutes) >= 10) achievements.push(`Logged ${toHours(monthMinutes)} study hours this month`);
    if (monthProblems >= 15) achievements.push(`Solved ${monthProblems} coding problems this month`);
    if (monthTopicsCompleted >= 3) achievements.push(`Completed ${monthTopicsCompleted} curriculum topics this month`);
    if (monthlyConsistencyPercentage >= 70 && activeDaysThisMonth >= 3) {
      achievements.push(`Hit ${monthlyConsistencyPercentage}% monthly consistency rate`);
    }
    if (achievements.length === 0 && eligibleSessions.length > 0) {
      achievements.push(`Completed ${activeDaysThisMonth} active learning day${activeDaysThisMonth === 1 ? '' : 's'} this month`);
    }

    const improvementAreas: string[] = [];
    if (overdueRevisionsCount > 0) {
      improvementAreas.push(`Clear ${overdueRevisionsCount} overdue revision topic${overdueRevisionsCount === 1 ? '' : 's'}`);
    }
    const lowCompletionSubjects = subjectRecords
      .filter((s) => s.totalTopics > 0 && s.completionPercentage < 40)
      .slice(0, 2);
    for (const subj of lowCompletionSubjects) {
      improvementAreas.push(`Build momentum in ${subj.name} (${subj.completionPercentage}% complete)`);
    }
    if (monthlyConsistencyPercentage < 60 && elapsedDaysThisMonth >= 4) {
      improvementAreas.push(`Lift monthly consistency above 60% (currently ${monthlyConsistencyPercentage}%)`);
    }
    const needsRevCount = topicRecords.filter((t) => t.status === 'Needs Revision').length;
    if (needsRevCount > 0) {
      improvementAreas.push(`Review ${needsRevCount} topic${needsRevCount === 1 ? '' : 's'} flagged as Needs Revision`);
    }

    const monthlyReport: MonthlyReport = {
      monthKey: currentMonthKey,
      monthLabel: format(todayObj, 'MMMM yyyy'),
      totalMinutes: monthMinutes,
      totalHours: toHours(monthMinutes),
      activeDays: activeDaysThisMonth,
      elapsedDays: elapsedDaysThisMonth,
      inactiveDays: totalInactiveDaysThisMonth,
      consistencyPercentage: monthlyConsistencyPercentage,
      topicsCompleted: monthTopicsCompleted,
      problemsSolved: monthProblems,
      progressPercentage: overallProgressPercentage,
      achievements,
      improvementAreas,
      subjectBreakdown: subjectRecords
        .map((s) => {
          const ms = monthSubjMinutes.get(s.id) || { minutes: 0, problems: 0 };
          return {
            subjectName: s.name,
            color: s.color,
            hours: toHours(ms.minutes),
            problems: ms.problems,
            completionPercentage: s.completionPercentage,
          };
        })
        .filter((s) => s.hours > 0 || s.problems > 0 || s.completionPercentage > 0)
        .sort((a, b) => b.hours - a.hours),
    };

    // Enrich goals with auto-tracked calculations
    const goalRecords: GoalRecord[] = goalRows.map((g) => {
      let computedValue = g.currentValue;
      const unit = g.unit as GoalUnit;
      if (g.autoTrack) {
        switch (g.category as GoalCategory) {
          case 'Daily Study Hours':
            computedValue =
              unit === 'minutes'
                ? todayStudyMinutes
                : Math.round((todayStudyMinutes / 60) * 10) / 10;
            break;
          case 'Daily Problems':
            computedValue = todayProblemsSolved;
            break;
          case 'Topic Completion':
            computedValue = g.subjectId
              ? topicRecords.filter((t) => t.subjectId === g.subjectId && t.status === 'Completed').length
              : totalTopicsCompleted;
            break;
          case 'Problem Solving':
            computedValue = g.subjectId
              ? eligibleSessions
                  .filter((s) => s.subjectId === g.subjectId)
                  .reduce((acc, s) => acc + s.problemsSolved, 0)
              : totalProblemsSolved;
            break;
          case 'Subject Hours': {
            const totalMin = g.subjectId
              ? eligibleSessions
                  .filter((s) => s.subjectId === g.subjectId)
                  .reduce((acc, s) => acc + s.durationMinutes, 0)
              : totalStudyMinutes;
            computedValue = unit === 'minutes' ? totalMin : toHours(totalMin);
            break;
          }
          default:
            computedValue = g.currentValue;
        }
      }
      const completionPercentage =
        g.targetValue > 0 ? Math.min(100, Math.round((computedValue / g.targetValue) * 100)) : 0;
      const derivedStatus: GoalStatus =
        g.status === 'Paused'
          ? 'Paused'
          : completionPercentage >= 100
            ? 'Completed'
            : g.autoTrack
              ? 'Active'
              : (g.status as GoalStatus);

      return {
        id: g.id,
        title: g.title,
        category: g.category as GoalCategory,
        targetValue: g.targetValue,
        currentValue: g.currentValue,
        computedValue,
        unit,
        deadline: g.deadline,
        autoTrack: g.autoTrack,
        subjectId: g.subjectId,
        subjectName: g.subjectId ? subjectMap.get(g.subjectId)?.name || null : null,
        status: derivedStatus,
        completionPercentage,
        createdAt: g.createdAt.toISOString(),
        updatedAt: g.updatedAt.toISOString(),
      };
    });

    const studyPlan: StudyPlanBlockRecord[] = planRows.map((block) => ({
      id: block.id,
      title: block.title,
      description: block.description,
      durationMinutes: block.durationMinutes,
      sortOrder: block.sortOrder,
      cadence: block.cadence,
      active: block.active,
    }));

    return {
      profile,
      subjects: subjectRecords,
      topics: topicRecords,
      sessions: sessionRecords,
      revisions: revisionRecords,
      goals: goalRecords,
      studyPlan,
      stats,
      weeklyChart,
      monthlyChart,
      subjectDistribution,
      heatmap,
      weeklyReport,
      monthlyReport,
      todayDate,
    };
  } catch (error) {
    throw wrapDbError('getBootstrapData', error);
  }
}

function monthHours(minutes: number): number {
  return minutes / 60;
}

export async function verifySubjectOwnership(userId: number, subjectId: number) {
  const [row] = await db
    .select({ id: subjects.id, name: subjects.name })
    .from(subjects)
    .where(and(eq(subjects.id, subjectId), eq(subjects.userId, userId)))
    .limit(1);
  return row ?? null;
}

export async function verifyTopicOwnership(userId: number, topicId: number) {
  const [row] = await db
    .select({ id: topics.id, subjectId: topics.subjectId, name: topics.name })
    .from(topics)
    .where(and(eq(topics.id, topicId), eq(topics.userId, userId)))
    .limit(1);
  return row ?? null;
}

export async function hasDuplicateTopic(
  userId: number,
  subjectId: number,
  name: string,
  excludeTopicId?: number,
): Promise<boolean> {
  const normalized = name.trim().toLowerCase();
  const conditions = [
    eq(topics.userId, userId),
    eq(topics.subjectId, subjectId),
    sql`LOWER(TRIM(${topics.name})) = ${normalized}`,
  ];
  if (excludeTopicId !== undefined) {
    conditions.push(ne(topics.id, excludeTopicId));
  }
  const [row] = await db
    .select({ id: topics.id })
    .from(topics)
    .where(and(...conditions))
    .limit(1);
  return Boolean(row);
}

export async function hasDuplicatePendingRevision(
  userId: number,
  subjectId: number,
  topicName: string,
  scheduledDate: string,
): Promise<boolean> {
  const normalized = topicName.trim().toLowerCase();
  const [row] = await db
    .select({ id: revisions.id })
    .from(revisions)
    .where(
      and(
        eq(revisions.userId, userId),
        eq(revisions.subjectId, subjectId),
        eq(revisions.scheduledDate, scheduledDate),
        eq(revisions.status, 'Pending'),
        sql`LOWER(TRIM(${revisions.topicName})) = ${normalized}`,
      ),
    )
    .limit(1);
  return Boolean(row);
}

const STARTER_TOPICS_BY_SUBJECT: Record<string, { name: string; difficulty: 'Easy' | 'Medium' | 'Hard' }[]> = {
  Java: [
    { name: 'OOP Pillars & Polymorphism', difficulty: 'Easy' },
    { name: 'Collections Framework (List, Set, Map)', difficulty: 'Medium' },
    { name: 'Exception Handling & Generics', difficulty: 'Medium' },
    { name: 'Java 8 Streams & Lambda Expressions', difficulty: 'Medium' },
    { name: 'Multithreading & Concurrency Basics', difficulty: 'Hard' },
  ],
  'Data Structures and Algorithms': [
    { name: 'Arrays, Prefix Sums & Sliding Window', difficulty: 'Easy' },
    { name: 'Strings & Two Pointers', difficulty: 'Easy' },
    { name: 'Binary Search & Search Space Problems', difficulty: 'Medium' },
    { name: 'Linked Lists, Stacks & Queues', difficulty: 'Medium' },
    { name: 'Binary Trees, BST & Traversals', difficulty: 'Medium' },
    { name: 'Graphs (BFS, DFS, Shortest Path)', difficulty: 'Hard' },
    { name: 'Dynamic Programming (1D & 2D)', difficulty: 'Hard' },
  ],
  Aptitude: [
    { name: 'Percentages, Profit & Loss', difficulty: 'Easy' },
    { name: 'Time, Speed & Distance', difficulty: 'Medium' },
    { name: 'Time & Work / Pipes & Cisterns', difficulty: 'Medium' },
    { name: 'Permutations, Combinations & Probability', difficulty: 'Hard' },
  ],
  'Logical Reasoning': [
    { name: 'Number & Letter Series', difficulty: 'Easy' },
    { name: 'Blood Relations & Direction Sense', difficulty: 'Easy' },
    { name: 'Seating Arrangements & Puzzles', difficulty: 'Medium' },
    { name: 'Syllogisms & Data Sufficiency', difficulty: 'Medium' },
  ],
  'Verbal Ability': [
    { name: 'Reading Comprehension Practice', difficulty: 'Medium' },
    { name: 'Grammar & Error Spotting', difficulty: 'Easy' },
    { name: 'Para-Jumbles & Sentence Completion', difficulty: 'Medium' },
  ],
  SQL: [
    { name: 'SELECT, Filtering & Aggregations', difficulty: 'Easy' },
    { name: 'INNER, LEFT, RIGHT & Self Joins', difficulty: 'Medium' },
    { name: 'Subqueries, CTEs & Window Functions', difficulty: 'Hard' },
    { name: 'Indexing & Query Optimization', difficulty: 'Hard' },
  ],
  DBMS: [
    { name: 'ER Diagrams & Relational Keys', difficulty: 'Easy' },
    { name: 'Normalization (1NF, 2NF, 3NF, BCNF)', difficulty: 'Medium' },
    { name: 'Transactions, ACID & Concurrency Control', difficulty: 'Hard' },
  ],
  'Operating Systems': [
    { name: 'Processes, Threads & Context Switching', difficulty: 'Easy' },
    { name: 'CPU Scheduling Algorithms', difficulty: 'Medium' },
    { name: 'Deadlocks & Banker Algorithm', difficulty: 'Medium' },
    { name: 'Paging, Virtual Memory & Page Replacement', difficulty: 'Hard' },
  ],
  'Computer Networks': [
    { name: 'OSI & TCP/IP Reference Models', difficulty: 'Easy' },
    { name: 'HTTP/HTTPS, DNS & REST Basics', difficulty: 'Medium' },
    { name: 'TCP Handshake, Flow & Congestion Control', difficulty: 'Hard' },
  ],
  'Software Development': [
    { name: 'Git Branching, Rebasing & PR Workflows', difficulty: 'Easy' },
    { name: 'REST API Design & Authentication', difficulty: 'Medium' },
    { name: 'Testing, Clean Code & SOLID Principles', difficulty: 'Medium' },
  ],
  'Interview Preparation': [
    { name: 'Resume Project Deep-Dive Notes', difficulty: 'Medium' },
    { name: 'Behavioral & HR Question Stories (STAR)', difficulty: 'Easy' },
    { name: 'Timed Mock Technical Interviews', difficulty: 'Hard' },
  ],
};

export async function seedStarterTopics(userId: number): Promise<number> {
  try {
    await ensureDefaultSubjects(userId);
    const userSubjects = await db
      .select()
      .from(subjects)
      .where(eq(subjects.userId, userId));

    const existingTopics = await db
      .select({ subjectId: topics.subjectId, name: topics.name })
      .from(topics)
      .where(eq(topics.userId, userId));

    const existingKeys = new Set(existingTopics.map((t) => `${t.subjectId}::${t.name.toLowerCase()}`));
    const toInsert: Array<{
      userId: number;
      subjectId: number;
      name: string;
      status: string;
      difficulty: string;
      understanding: string;
      notes: string;
    }> = [];

    for (const subj of userSubjects) {
      const list = STARTER_TOPICS_BY_SUBJECT[subj.name];
      if (!list) continue;
      for (const item of list) {
        const key = `${subj.id}::${item.name.toLowerCase()}`;
        if (existingKeys.has(key)) continue;
        toInsert.push({
          userId,
          subjectId: subj.id,
          name: item.name,
          status: 'Not Started',
          difficulty: item.difficulty,
          understanding: 'Beginner',
          notes: '',
        });
      }
    }

    if (toInsert.length > 0) {
      await db.insert(topics).values(toInsert);
    }

    return toInsert.length;
  } catch (error) {
    throw wrapDbError('seedStarterTopics', error);
  }
}

export async function markRevisionComplete(
  userId: number,
  revisionId: number,
  revisedDate: string,
  confidence: string,
  notes: string,
  nextScheduledDate?: string,
) {
  try {
    return await db.transaction(async (tx) => {
      const [rev] = await tx
        .select()
        .from(revisions)
        .where(and(eq(revisions.id, revisionId), eq(revisions.userId, userId)))
        .limit(1);

      if (!rev) return null;

      await tx.insert(revisionLogs).values({
        userId,
        revisionId: rev.id,
        revisedDate,
        confidence,
        notes,
      });

      const newCount = rev.revisionCount + 1;
      const isRescheduling = Boolean(nextScheduledDate && isValidCalendarDate(nextScheduledDate));
      const [updated] = await tx
        .update(revisions)
        .set({
          revisionCount: newCount,
          lastRevisedDate: revisedDate,
          status: isRescheduling ? 'Pending' : 'Revised',
          scheduledDate: isRescheduling ? nextScheduledDate! : rev.scheduledDate,
          notes: notes || rev.notes,
        })
        .where(and(eq(revisions.id, rev.id), eq(revisions.userId, userId)))
        .returning();

      // Update linked topic if present
      if (rev.topicId) {
        await tx
          .update(topics)
          .set({
            understanding: confidence,
            status: confidence === 'Mastered' || confidence === 'Good' ? 'Completed' : 'Needs Revision',
            completedAt:
              confidence === 'Mastered' || confidence === 'Good' ? revisedDate : null,
            updatedAt: new Date(),
          })
          .where(and(eq(topics.id, rev.topicId), eq(topics.userId, userId)));
      }

      return updated;
    });
  } catch (error) {
    throw wrapDbError('markRevisionComplete', error);
  }
}

export function suggestNextRevisionDate(currentDate: string, revisionCount: number): string {
  const days = revisionCount <= 1 ? 3 : revisionCount === 2 ? 7 : revisionCount === 3 ? 14 : 30;
  return format(addDays(parseISO(currentDate), days), 'yyyy-MM-dd');
}

export async function clearAllUserLearningData(userId: number) {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(revisionLogs).where(eq(revisionLogs.userId, userId));
      await tx.delete(revisions).where(eq(revisions.userId, userId));
      await tx.delete(learningSessions).where(eq(learningSessions.userId, userId));
      await tx.delete(goals).where(eq(goals.userId, userId));
      await tx.delete(topics).where(eq(topics.userId, userId));

      const customSubjects = await tx
        .select({ id: subjects.id })
        .from(subjects)
        .where(and(eq(subjects.userId, userId), eq(subjects.isDefault, false)));

      if (customSubjects.length > 0) {
        await tx
          .delete(subjects)
          .where(
            and(
              eq(subjects.userId, userId),
              inArray(
                subjects.id,
                customSubjects.map((c) => c.id),
              ),
            ),
          );
      }
    });

    await ensureDefaultSubjects(userId);
  } catch (error) {
    throw wrapDbError('clearAllUserLearningData', error);
  }
}
