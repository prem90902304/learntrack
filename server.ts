import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from './src/db/index.ts';
import {
  goals,
  learningSessions,
  revisions,
  subjects,
  studyPlanBlocks,
  topics,
  users,
} from './src/db/schema.ts';
import {
  clearAllUserLearningData,
  getBootstrapData,
  getOrCreateUser,
  hasDuplicatePendingRevision,
  hasDuplicateTopic,
  isValidCalendarDate,
  markRevisionComplete,
  normalizeTodayDate,
  recomputeLearningDayNumbers,
  seedStarterTopics,
  suggestNextRevisionDate,
  verifySubjectOwnership,
  verifyTopicOwnership,
} from './src/db/learntrack.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
app.use(express.json({ limit: '1mb' }));

const dateSchema = z
  .string()
  .refine(isValidCalendarDate, 'Use a valid YYYY-MM-DD calendar date');
const timeSchema = z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:mm time format').optional().default('09:00');
const difficultySchema = z.enum(['Easy', 'Medium', 'Hard']);
const understandingSchema = z.enum(['Beginner', 'Intermediate', 'Good', 'Mastered']);
const sessionStatusSchema = z.enum(['Completed', 'In Progress', 'Needs Revision']);
const topicStatusSchema = z.enum(['Not Started', 'In Progress', 'Completed', 'Needs Revision']);
const goalCategorySchema = z.enum([
  'Daily Study Hours',
  'Daily Problems',
  'Topic Completion',
  'Problem Solving',
  'Subject Hours',
  'Custom',
]);
const goalUnitSchema = z.enum(['hours', 'minutes', 'problems', 'topics', 'days', 'units']);
const goalStatusSchema = z.enum(['Active', 'Completed', 'Paused']);
const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Provide a valid 6-digit hex color');

const profileUpdateSchema = z.object({
  displayName: z.string().trim().min(1).max(80).optional(),
  dailyStudyTargetMinutes: z.number().int().min(15).max(960).optional(),
  dailyProblemsTarget: z.number().int().min(0).max(200).optional(),
  themePreference: z.enum(['dark', 'light']).optional(),
});

const subjectSchema = z.object({
  name: z.string().trim().min(1, 'Subject name is required').max(64),
  description: z.string().trim().max(240).optional().default(''),
  color: hexColorSchema.optional().default('#5B7CFA'),
});

const studyPlanBlockSchema = z.object({
  title: z.string().trim().min(1, 'Block name is required').max(80),
  description: z.string().trim().max(240).optional().default(''),
  durationMinutes: z.number().int().min(1).max(600),
});

const topicSchema = z.object({
  subjectId: z.number().int().positive(),
  name: z.string().trim().min(1, 'Topic name is required').max(120),
  status: topicStatusSchema.optional().default('Not Started'),
  difficulty: difficultySchema.optional().default('Medium'),
  understanding: understandingSchema.optional().default('Beginner'),
  notes: z.string().trim().max(2000).optional().default(''),
  completedAt: dateSchema.nullable().optional(),
});

const sessionSchema = z.object({
  subjectId: z.number().int().positive(),
  topicId: z.number().int().positive().nullable().optional(),
  planBlockId: z.number().int().positive().nullable().optional(),
  sessionDate: dateSchema,
  topicName: z.string().trim().min(1, 'Topic name is required').max(140),
  subtopics: z.string().trim().max(400).optional().default(''),
  description: z.string().trim().max(3000).optional().default(''),
  startTime: timeSchema,
  durationMinutes: z.number().int().min(1, 'Duration must be at least 1 minute').max(960),
  problemsSolved: z.number().int().min(0).max(500).optional().default(0),
  difficulty: difficultySchema.optional().default('Medium'),
  understanding: understandingSchema.optional().default('Intermediate'),
  status: sessionStatusSchema.optional().default('Completed'),
  personalNotes: z.string().trim().max(3000).optional().default(''),
  improvementNotes: z.string().trim().max(2000).optional().default(''),
});

const revisionCreateSchema = z.object({
  subjectId: z.number().int().positive(),
  topicId: z.number().int().positive().nullable().optional(),
  topicName: z.string().trim().min(1, 'Topic name is required').max(140),
  scheduledDate: dateSchema,
  notes: z.string().trim().max(1500).optional().default(''),
});

const revisionUpdateSchema = z.object({
  scheduledDate: dateSchema.optional(),
  status: z.enum(['Pending', 'Revised']).optional(),
  notes: z.string().trim().max(1500).optional(),
  topicName: z.string().trim().min(1).max(140).optional(),
});

const revisionCompleteSchema = z.object({
  revisedDate: dateSchema,
  confidence: understandingSchema.optional().default('Good'),
  notes: z.string().trim().max(1500).optional().default(''),
  scheduleNext: z.boolean().optional().default(false),
  nextScheduledDate: dateSchema.optional(),
});

const goalSchema = z.object({
  title: z.string().trim().min(1, 'Goal title is required').max(140),
  category: goalCategorySchema.optional().default('Custom'),
  targetValue: z.number().int().min(1, 'Target must be at least 1').max(100000),
  currentValue: z.number().int().min(0).max(100000).optional().default(0),
  unit: goalUnitSchema.optional().default('units'),
  deadline: dateSchema.nullable().optional(),
  autoTrack: z.boolean().optional().default(false),
  subjectId: z.number().int().positive().nullable().optional(),
  status: goalStatusSchema.optional().default('Active'),
});

function parseIdParam(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

async function resolveCurrentUser(req: AuthRequest) {
  const uid = req.user!.uid;
  const email = req.user!.email ?? '';
  const name = typeof req.user!.name === 'string' ? req.user!.name : undefined;
  return getOrCreateUser(uid, email, name);
}

// Health endpoint (non-authenticated, no DB probe)
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Full dashboard bootstrap (returns all user data + derived stats/charts/reports)
app.get('/api/bootstrap', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const todayParam = typeof req.query['today'] === 'string' ? req.query['today'] : undefined;
    const data = await getBootstrapData(user.id, todayParam);
    res.json(data);
  } catch (error) {
    console.error('Bootstrap error:', error);
    res.status(500).json({ error: 'Unable to load your learning data right now.' });
  }
});

// Profile & settings
app.patch('/api/profile', requireAuth, async (req: AuthRequest, res) => {
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile settings' });
    return;
  }
  try {
    const user = await resolveCurrentUser(req);
    const [updated] = await db
      .update(users)
      .set({
        ...(parsed.data.displayName !== undefined ? { displayName: parsed.data.displayName } : {}),
        ...(parsed.data.dailyStudyTargetMinutes !== undefined
          ? { dailyStudyTargetMinutes: parsed.data.dailyStudyTargetMinutes }
          : {}),
        ...(parsed.data.dailyProblemsTarget !== undefined
          ? { dailyProblemsTarget: parsed.data.dailyProblemsTarget }
          : {}),
        ...(parsed.data.themePreference !== undefined
          ? { themePreference: parsed.data.themePreference }
          : {}),
      })
      .where(eq(users.id, user.id))
      .returning();

    res.json({ profile: updated });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Failed to update settings.' });
  }
});

app.post('/api/settings/reset-data', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    await clearAllUserLearningData(user.id);
    res.json({ ok: true });
  } catch (error) {
    console.error('Reset data error:', error);
    res.status(500).json({ error: 'Failed to reset learning data.' });
  }
});

// Subjects CRUD + optional starter curriculum topics
app.post('/api/study-plan', requireAuth, async (req: AuthRequest, res) => {
  const parsed = studyPlanBlockSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid plan block' });
    return;
  }
  try {
    const user = await resolveCurrentUser(req);
    const [lastBlock] = await db.select({ sortOrder: studyPlanBlocks.sortOrder })
      .from(studyPlanBlocks).where(eq(studyPlanBlocks.userId, user.id))
      .orderBy(desc(studyPlanBlocks.sortOrder)).limit(1);
    const [created] = await db.insert(studyPlanBlocks).values({
      userId: user.id,
      ...parsed.data,
      sortOrder: lastBlock ? lastBlock.sortOrder + 1 : 0,
    }).returning();
    res.status(201).json({ block: created });
  } catch (error) {
    console.error('Create study plan block error:', error);
    res.status(500).json({ error: 'Failed to add plan block.' });
  }
});

app.patch('/api/study-plan/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const parsed = studyPlanBlockSchema.partial().safeParse(req.body);
  if (!Number.isInteger(id) || id < 1 || !parsed.success || Object.keys(parsed.data).length === 0) {
    res.status(400).json({ error: 'Provide a valid plan block update.' });
    return;
  }
  try {
    const user = await resolveCurrentUser(req);
    const [updated] = await db.update(studyPlanBlocks)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(and(eq(studyPlanBlocks.id, id), eq(studyPlanBlocks.userId, user.id)))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Plan block not found.' });
      return;
    }
    res.json({ block: updated });
  } catch (error) {
    console.error('Update study plan block error:', error);
    res.status(500).json({ error: 'Failed to update plan block.' });
  }
});

app.delete('/api/study-plan/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    res.status(400).json({ error: 'Provide a valid plan block.' });
    return;
  }
  try {
    const user = await resolveCurrentUser(req);
    const [deleted] = await db.update(studyPlanBlocks)
      .set({ active: false, updatedAt: new Date() })
      .where(and(eq(studyPlanBlocks.id, id), eq(studyPlanBlocks.userId, user.id), eq(studyPlanBlocks.active, true)))
      .returning({ id: studyPlanBlocks.id });
    if (!deleted) {
      res.status(404).json({ error: 'Plan block not found.' });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete study plan block error:', error);
    res.status(500).json({ error: 'Failed to delete plan block.' });
  }
});

app.post('/api/subjects', requireAuth, async (req: AuthRequest, res) => {
  const parsed = subjectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid subject data' });
    return;
  }
  try {
    const user = await resolveCurrentUser(req);
    const [created] = await db
      .insert(subjects)
      .values({
        userId: user.id,
        name: parsed.data.name,
        description: parsed.data.description,
        color: parsed.data.color,
        isDefault: false,
      })
      .returning();
    res.status(201).json({ subject: created });
  } catch (error: unknown) {
    const pgCode =
      (error as { code?: string; cause?: { code?: string } })?.code ||
      (error as { cause?: { code?: string } })?.cause?.code;
    if (pgCode === '23505') {
      res.status(409).json({ error: 'A subject with this name already exists.' });
      return;
    }
    console.error('Create subject error:', error);
    res.status(500).json({ error: 'Failed to create subject.' });
  }
});

app.patch('/api/subjects/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = parseIdParam(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid subject ID' });
    return;
  }
  const parsed = subjectSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid subject update' });
    return;
  }
  try {
    const user = await resolveCurrentUser(req);
    const [updated] = await db
      .update(subjects)
      .set(parsed.data)
      .where(and(eq(subjects.id, id), eq(subjects.userId, user.id)))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Subject not found.' });
      return;
    }
    res.json({ subject: updated });
  } catch (error: unknown) {
    const pgCode =
      (error as { code?: string; cause?: { code?: string } })?.code ||
      (error as { cause?: { code?: string } })?.cause?.code;
    if (pgCode === '23505') {
      res.status(409).json({ error: 'Another subject already uses that name.' });
      return;
    }
    console.error('Update subject error:', error);
    res.status(500).json({ error: 'Failed to update subject.' });
  }
});

app.delete('/api/subjects/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = parseIdParam(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid subject ID' });
    return;
  }
  try {
    const user = await resolveCurrentUser(req);
    const [deleted] = await db
      .delete(subjects)
      .where(and(eq(subjects.id, id), eq(subjects.userId, user.id)))
      .returning({ id: subjects.id });
    if (!deleted) {
      res.status(404).json({ error: 'Subject not found.' });
      return;
    }
    await recomputeLearningDayNumbers(user.id);
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete subject error:', error);
    res.status(500).json({ error: 'Failed to delete subject.' });
  }
});

app.post('/api/subjects/seed-starter-topics', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveCurrentUser(req);
    const addedCount = await seedStarterTopics(user.id);
    res.json({ addedCount });
  } catch (error) {
    console.error('Seed starter topics error:', error);
    res.status(500).json({ error: 'Failed to add starter curriculum topics.' });
  }
});

// Topics CRUD
app.post('/api/topics', requireAuth, async (req: AuthRequest, res) => {
  const parsed = topicSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid topic data' });
    return;
  }
  try {
    const user = await resolveCurrentUser(req);
    const subj = await verifySubjectOwnership(user.id, parsed.data.subjectId);
    if (!subj) {
      res.status(404).json({ error: 'Selected subject not found.' });
      return;
    }
    const isDup = await hasDuplicateTopic(user.id, parsed.data.subjectId, parsed.data.name);
    if (isDup) {
      res.status(409).json({ error: 'A topic with this name already exists in the selected subject.' });
      return;
    }
    const todayParam = typeof req.query['today'] === 'string' ? req.query['today'] : undefined;
    const today = normalizeTodayDate(todayParam);
    const completedAt =
      parsed.data.status === 'Completed' ? parsed.data.completedAt || today : null;

    const [created] = await db
      .insert(topics)
      .values({
        userId: user.id,
        subjectId: parsed.data.subjectId,
        name: parsed.data.name,
        status: parsed.data.status,
        difficulty: parsed.data.difficulty,
        understanding: parsed.data.understanding,
        notes: parsed.data.notes,
        completedAt,
      })
      .returning();

    res.status(201).json({ topic: created });
  } catch (error) {
    console.error('Create topic error:', error);
    res.status(500).json({ error: 'Failed to create topic.' });
  }
});

app.patch('/api/topics/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = parseIdParam(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid topic ID' });
    return;
  }
  const parsed = topicSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid topic update' });
    return;
  }
  try {
    const user = await resolveCurrentUser(req);
    const [existing] = await db
      .select()
      .from(topics)
      .where(and(eq(topics.id, id), eq(topics.userId, user.id)))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Topic not found.' });
      return;
    }

    const effectiveSubjectId = parsed.data.subjectId ?? existing.subjectId;
    if (parsed.data.subjectId !== undefined) {
      const subj = await verifySubjectOwnership(user.id, parsed.data.subjectId);
      if (!subj) {
        res.status(404).json({ error: 'Selected subject not found.' });
        return;
      }
    }

    const effectiveName = parsed.data.name ?? existing.name;
    if (parsed.data.name !== undefined || parsed.data.subjectId !== undefined) {
      const isDup = await hasDuplicateTopic(user.id, effectiveSubjectId, effectiveName, id);
      if (isDup) {
        res.status(409).json({ error: 'Another topic with this name already exists in that subject.' });
        return;
      }
    }

    const todayParam = typeof req.query['today'] === 'string' ? req.query['today'] : undefined;
    const today = normalizeTodayDate(todayParam);
    const nextStatus = parsed.data.status ?? existing.status;
    let nextCompletedAt = existing.completedAt;
    if (parsed.data.status === 'Completed' && !existing.completedAt) {
      nextCompletedAt = parsed.data.completedAt || today;
    } else if (parsed.data.status && parsed.data.status !== 'Completed') {
      nextCompletedAt = null;
    } else if (parsed.data.completedAt !== undefined) {
      nextCompletedAt = parsed.data.completedAt;
    }

    const [updated] = await db
      .update(topics)
      .set({
        ...parsed.data,
        status: nextStatus,
        completedAt: nextCompletedAt,
        updatedAt: new Date(),
      })
      .where(and(eq(topics.id, id), eq(topics.userId, user.id)))
      .returning();

    res.json({ topic: updated });
  } catch (error) {
    console.error('Update topic error:', error);
    res.status(500).json({ error: 'Failed to update topic.' });
  }
});

app.delete('/api/topics/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = parseIdParam(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid topic ID' });
    return;
  }
  try {
    const user = await resolveCurrentUser(req);
    const [deleted] = await db
      .delete(topics)
      .where(and(eq(topics.id, id), eq(topics.userId, user.id)))
      .returning({ id: topics.id });
    if (!deleted) {
      res.status(404).json({ error: 'Topic not found.' });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete topic error:', error);
    res.status(500).json({ error: 'Failed to delete topic.' });
  }
});

// Learning Sessions CRUD
app.post('/api/sessions', requireAuth, async (req: AuthRequest, res) => {
  const parsed = sessionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid learning session' });
    return;
  }
  try {
    const user = await resolveCurrentUser(req);
    const subj = await verifySubjectOwnership(user.id, parsed.data.subjectId);
    if (!subj) {
      res.status(404).json({ error: 'Selected subject not found.' });
      return;
    }

    const linkedTopicId: number | null = parsed.data.topicId ?? null;
    if (linkedTopicId !== null) {
      const topicRow = await verifyTopicOwnership(user.id, linkedTopicId);
      if (!topicRow) {
        res.status(404).json({ error: 'Selected topic not found.' });
        return;
      }
      if (topicRow.subjectId !== parsed.data.subjectId) {
        res.status(400).json({ error: 'Selected topic does not belong to the selected subject.' });
        return;
      }
    }

    const linkedPlanBlockId: number | null = parsed.data.planBlockId ?? null;
    if (linkedPlanBlockId !== null) {
      const [planBlock] = await db
        .select({ id: studyPlanBlocks.id })
        .from(studyPlanBlocks)
        .where(and(eq(studyPlanBlocks.id, linkedPlanBlockId), eq(studyPlanBlocks.userId, user.id)))
        .limit(1);
      if (!planBlock) {
        res.status(404).json({ error: 'Selected plan block not found.' });
        return;
      }
    }

    const todayParam = typeof req.query['today'] === 'string' ? req.query['today'] : undefined;
    const today = normalizeTodayDate(todayParam);

    const [created] = await db
      .insert(learningSessions)
      .values({
        userId: user.id,
        subjectId: parsed.data.subjectId,
        topicId: linkedTopicId,
        planBlockId: linkedPlanBlockId,
        sessionDate: parsed.data.sessionDate,
        learningDayNumber: 1,
        topicName: parsed.data.topicName,
        subtopics: parsed.data.subtopics,
        description: parsed.data.description,
        startTime: parsed.data.startTime,
        durationMinutes: parsed.data.durationMinutes,
        problemsSolved: parsed.data.problemsSolved,
        difficulty: parsed.data.difficulty,
        understanding: parsed.data.understanding,
        status: parsed.data.status,
        personalNotes: parsed.data.personalNotes,
        improvementNotes: parsed.data.improvementNotes,
      })
      .returning();

    // Sync linked topic status only for sessions on or before today (never future-dated sessions)
    if (linkedTopicId && parsed.data.sessionDate <= today) {
      await db
        .update(topics)
        .set({
          status: parsed.data.status,
          understanding: parsed.data.understanding,
          difficulty: parsed.data.difficulty,
          completedAt: parsed.data.status === 'Completed' ? parsed.data.sessionDate : null,
          updatedAt: new Date(),
        })
        .where(and(eq(topics.id, linkedTopicId), eq(topics.userId, user.id)));
    }

    await recomputeLearningDayNumbers(user.id);
    const [refreshed] = await db
      .select()
      .from(learningSessions)
      .where(and(eq(learningSessions.id, created.id), eq(learningSessions.userId, user.id)))
      .limit(1);

    res.status(201).json({ session: refreshed || created });
  } catch (error) {
    console.error('Create session error:', error);
    res.status(500).json({ error: 'Failed to save learning session.' });
  }
});

app.patch('/api/sessions/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = parseIdParam(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid session ID' });
    return;
  }
  const parsed = sessionSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid session update' });
    return;
  }
  try {
    const user = await resolveCurrentUser(req);
    const [existing] = await db
      .select()
      .from(learningSessions)
      .where(and(eq(learningSessions.id, id), eq(learningSessions.userId, user.id)))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Session not found.' });
      return;
    }

    const effectiveSubjectId = parsed.data.subjectId ?? existing.subjectId;
    if (parsed.data.subjectId !== undefined) {
      const subj = await verifySubjectOwnership(user.id, parsed.data.subjectId);
      if (!subj) {
        res.status(404).json({ error: 'Selected subject not found.' });
        return;
      }
    }

    const effectiveTopicId =
      parsed.data.topicId !== undefined ? parsed.data.topicId : existing.topicId;
    if (effectiveTopicId !== null) {
      const topicRow = await verifyTopicOwnership(user.id, effectiveTopicId);
      if (!topicRow) {
        res.status(404).json({ error: 'Selected topic not found.' });
        return;
      }
      if (topicRow.subjectId !== effectiveSubjectId) {
        res.status(400).json({ error: 'Selected topic does not belong to the selected subject.' });
        return;
      }
    }

    const effectivePlanBlockId =
      parsed.data.planBlockId !== undefined ? parsed.data.planBlockId : existing.planBlockId;
    if (effectivePlanBlockId !== null) {
      const [planBlock] = await db
        .select({ id: studyPlanBlocks.id })
        .from(studyPlanBlocks)
        .where(and(eq(studyPlanBlocks.id, effectivePlanBlockId), eq(studyPlanBlocks.userId, user.id)))
        .limit(1);
      if (!planBlock) {
        res.status(404).json({ error: 'Selected plan block not found.' });
        return;
      }
    }

    const [updated] = await db
      .update(learningSessions)
      .set({
        ...parsed.data,
        updatedAt: new Date(),
      })
      .where(and(eq(learningSessions.id, id), eq(learningSessions.userId, user.id)))
      .returning();

    await recomputeLearningDayNumbers(user.id);
    const [refreshed] = await db
      .select()
      .from(learningSessions)
      .where(and(eq(learningSessions.id, id), eq(learningSessions.userId, user.id)))
      .limit(1);

    res.json({ session: refreshed || updated });
  } catch (error) {
    console.error('Update session error:', error);
    res.status(500).json({ error: 'Failed to update learning session.' });
  }
});

app.delete('/api/sessions/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = parseIdParam(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid session ID' });
    return;
  }
  try {
    const user = await resolveCurrentUser(req);
    const [deleted] = await db
      .delete(learningSessions)
      .where(and(eq(learningSessions.id, id), eq(learningSessions.userId, user.id)))
      .returning({ id: learningSessions.id });
    if (!deleted) {
      res.status(404).json({ error: 'Session not found.' });
      return;
    }
    await recomputeLearningDayNumbers(user.id);
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete session error:', error);
    res.status(500).json({ error: 'Failed to delete learning session.' });
  }
});

// Revisions CRUD & completion with history logging
app.post('/api/revisions', requireAuth, async (req: AuthRequest, res) => {
  const parsed = revisionCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid revision task' });
    return;
  }
  try {
    const user = await resolveCurrentUser(req);
    const subj = await verifySubjectOwnership(user.id, parsed.data.subjectId);
    if (!subj) {
      res.status(404).json({ error: 'Selected subject not found.' });
      return;
    }
    const linkedTopicId: number | null = parsed.data.topicId ?? null;
    if (linkedTopicId !== null) {
      const topicRow = await verifyTopicOwnership(user.id, linkedTopicId);
      if (!topicRow) {
        res.status(404).json({ error: 'Selected topic not found.' });
        return;
      }
      if (topicRow.subjectId !== parsed.data.subjectId) {
        res.status(400).json({ error: 'Selected topic does not belong to the selected subject.' });
        return;
      }
    }

    const isDup = await hasDuplicatePendingRevision(
      user.id,
      parsed.data.subjectId,
      parsed.data.topicName,
      parsed.data.scheduledDate,
    );
    if (isDup) {
      res.status(409).json({ error: 'This topic is already scheduled for revision on that date.' });
      return;
    }

    const [created] = await db
      .insert(revisions)
      .values({
        userId: user.id,
        subjectId: parsed.data.subjectId,
        topicId: linkedTopicId,
        topicName: parsed.data.topicName,
        scheduledDate: parsed.data.scheduledDate,
        notes: parsed.data.notes,
        status: 'Pending',
        revisionCount: 0,
      })
      .returning();

    res.status(201).json({ revision: created });
  } catch (error) {
    console.error('Create revision error:', error);
    res.status(500).json({ error: 'Failed to schedule revision.' });
  }
});

app.patch('/api/revisions/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = parseIdParam(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid revision ID' });
    return;
  }
  const parsed = revisionUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid revision update' });
    return;
  }
  try {
    const user = await resolveCurrentUser(req);
    const [updated] = await db
      .update(revisions)
      .set(parsed.data)
      .where(and(eq(revisions.id, id), eq(revisions.userId, user.id)))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Revision item not found.' });
      return;
    }
    res.json({ revision: updated });
  } catch (error) {
    console.error('Update revision error:', error);
    res.status(500).json({ error: 'Failed to update revision.' });
  }
});

app.post('/api/revisions/:id/complete', requireAuth, async (req: AuthRequest, res) => {
  const id = parseIdParam(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid revision ID' });
    return;
  }
  const parsed = revisionCompleteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid completion data' });
    return;
  }
  try {
    const user = await resolveCurrentUser(req);
    const [existing] = await db
      .select()
      .from(revisions)
      .where(and(eq(revisions.id, id), eq(revisions.userId, user.id)))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Revision item not found.' });
      return;
    }

    const nextDate = parsed.data.scheduleNext
      ? parsed.data.nextScheduledDate ||
        suggestNextRevisionDate(parsed.data.revisedDate, existing.revisionCount + 1)
      : undefined;

    const updated = await markRevisionComplete(
      user.id,
      id,
      parsed.data.revisedDate,
      parsed.data.confidence,
      parsed.data.notes,
      nextDate,
    );
    res.json({ revision: updated });
  } catch (error) {
    console.error('Complete revision error:', error);
    res.status(500).json({ error: 'Failed to record revision.' });
  }
});

app.delete('/api/revisions/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = parseIdParam(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid revision ID' });
    return;
  }
  try {
    const user = await resolveCurrentUser(req);
    const [deleted] = await db
      .delete(revisions)
      .where(and(eq(revisions.id, id), eq(revisions.userId, user.id)))
      .returning({ id: revisions.id });
    if (!deleted) {
      res.status(404).json({ error: 'Revision item not found.' });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete revision error:', error);
    res.status(500).json({ error: 'Failed to delete revision.' });
  }
});

// Goals CRUD
app.post('/api/goals', requireAuth, async (req: AuthRequest, res) => {
  const parsed = goalSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid goal data' });
    return;
  }
  try {
    const user = await resolveCurrentUser(req);
    const subjectId: number | null = parsed.data.subjectId ?? null;
    if (subjectId !== null) {
      const subj = await verifySubjectOwnership(user.id, subjectId);
      if (!subj) {
        res.status(404).json({ error: 'Selected subject not found.' });
        return;
      }
    }

    const [created] = await db
      .insert(goals)
      .values({
        userId: user.id,
        title: parsed.data.title,
        category: parsed.data.category,
        targetValue: parsed.data.targetValue,
        currentValue: parsed.data.currentValue,
        unit: parsed.data.unit,
        deadline: parsed.data.deadline ?? null,
        autoTrack: parsed.data.autoTrack,
        subjectId,
        status: parsed.data.status,
      })
      .returning();

    res.status(201).json({ goal: created });
  } catch (error) {
    console.error('Create goal error:', error);
    res.status(500).json({ error: 'Failed to create goal.' });
  }
});

app.patch('/api/goals/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = parseIdParam(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid goal ID' });
    return;
  }
  const parsed = goalSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid goal update' });
    return;
  }
  try {
    const user = await resolveCurrentUser(req);
    if (parsed.data.subjectId) {
      const subj = await verifySubjectOwnership(user.id, parsed.data.subjectId);
      if (!subj) {
        res.status(404).json({ error: 'Selected subject not found.' });
        return;
      }
    }
    const [updated] = await db
      .update(goals)
      .set({
        ...parsed.data,
        updatedAt: new Date(),
      })
      .where(and(eq(goals.id, id), eq(goals.userId, user.id)))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Goal not found.' });
      return;
    }
    res.json({ goal: updated });
  } catch (error) {
    console.error('Update goal error:', error);
    res.status(500).json({ error: 'Failed to update goal.' });
  }
});

app.delete('/api/goals/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = parseIdParam(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid goal ID' });
    return;
  }
  try {
    const user = await resolveCurrentUser(req);
    const [deleted] = await db
      .delete(goals)
      .where(and(eq(goals.id, id), eq(goals.userId, user.id)))
      .returning({ id: goals.id });
    if (!deleted) {
      res.status(404).json({ error: 'Goal not found.' });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete goal error:', error);
    res.status(500).json({ error: 'Failed to delete goal.' });
  }
});

// Unknown API routes return clean JSON 404
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Clean JSON error handler (prevents leaking HTML stack traces on malformed JSON bodies)
app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  const syntaxErr = err as { status?: number; type?: string };
  if (syntaxErr?.type === 'entity.parse.failed' || syntaxErr?.status === 400) {
    res.status(400).json({ error: 'Invalid JSON request body.' });
    return;
  }
  if (err) {
    console.error('Unhandled request error:', err);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
    return;
  }
  next();
});

// Mount Vite in dev or serve built assets in production
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`LearnTrack server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
