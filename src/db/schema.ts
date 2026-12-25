import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').default(''),
  dailyStudyTargetMinutes: integer('daily_study_target_minutes').notNull().default(180),
  dailyProblemsTarget: integer('daily_problems_target').notNull().default(5),
  themePreference: text('theme_preference').notNull().default('dark'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const subjects = pgTable(
  'subjects',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    description: text('description').default(''),
    color: text('color').notNull().default('#5B7CFA'),
    isDefault: boolean('is_default').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('subjects_user_name_idx').on(table.userId, table.name),
    index('subjects_user_id_idx').on(table.userId),
  ],
);

export const studyPlanBlocks = pgTable(
  'study_plan_blocks',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    durationMinutes: integer('duration_minutes').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    cadence: text('cadence').notNull().default('daily'),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('study_plan_user_title_idx').on(table.userId, table.title),
    index('study_plan_user_order_idx').on(table.userId, table.sortOrder),
  ],
);

export const topics = pgTable(
  'topics',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    subjectId: integer('subject_id')
      .references(() => subjects.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    status: text('status').notNull().default('Not Started'),
    difficulty: text('difficulty').notNull().default('Medium'),
    understanding: text('understanding').notNull().default('Beginner'),
    notes: text('notes').default(''),
    completedAt: text('completed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('topics_user_id_idx').on(table.userId),
    index('topics_subject_id_idx').on(table.subjectId),
  ],
);

export const learningSessions = pgTable(
  'learning_sessions',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    subjectId: integer('subject_id')
      .references(() => subjects.id, { onDelete: 'cascade' })
      .notNull(),
    topicId: integer('topic_id').references(() => topics.id, { onDelete: 'set null' }),
    planBlockId: integer('plan_block_id').references(() => studyPlanBlocks.id, { onDelete: 'set null' }),
    sessionDate: text('session_date').notNull(),
    learningDayNumber: integer('learning_day_number').notNull().default(1),
    topicName: text('topic_name').notNull(),
    subtopics: text('subtopics').default(''),
    description: text('description').default(''),
    startTime: text('start_time').default('09:00'),
    durationMinutes: integer('duration_minutes').notNull(),
    problemsSolved: integer('problems_solved').notNull().default(0),
    difficulty: text('difficulty').notNull().default('Medium'),
    understanding: text('understanding').notNull().default('Intermediate'),
    status: text('status').notNull().default('Completed'),
    personalNotes: text('personal_notes').default(''),
    improvementNotes: text('improvement_notes').default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('sessions_user_id_idx').on(table.userId),
    index('sessions_user_date_idx').on(table.userId, table.sessionDate),
    index('sessions_subject_id_idx').on(table.subjectId),
    index('sessions_topic_id_idx').on(table.topicId),
    index('sessions_plan_block_id_idx').on(table.planBlockId),
  ],
);

export const revisions = pgTable(
  'revisions',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    subjectId: integer('subject_id')
      .references(() => subjects.id, { onDelete: 'cascade' })
      .notNull(),
    topicId: integer('topic_id').references(() => topics.id, { onDelete: 'set null' }),
    topicName: text('topic_name').notNull(),
    scheduledDate: text('scheduled_date').notNull(),
    status: text('status').notNull().default('Pending'),
    revisionCount: integer('revision_count').notNull().default(0),
    lastRevisedDate: text('last_revised_date'),
    notes: text('notes').default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('revisions_user_id_idx').on(table.userId),
    index('revisions_scheduled_idx').on(table.userId, table.scheduledDate),
    index('revisions_subject_id_idx').on(table.subjectId),
    index('revisions_topic_id_idx').on(table.topicId),
  ],
);

export const revisionLogs = pgTable(
  'revision_logs',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    revisionId: integer('revision_id')
      .references(() => revisions.id, { onDelete: 'cascade' })
      .notNull(),
    revisedDate: text('revised_date').notNull(),
    confidence: text('confidence').notNull().default('Good'),
    notes: text('notes').default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('revision_logs_revision_id_idx').on(table.revisionId),
    index('revision_logs_user_id_idx').on(table.userId),
  ],
);

export const goals = pgTable(
  'goals',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    category: text('category').notNull().default('Custom'),
    targetValue: integer('target_value').notNull(),
    currentValue: integer('current_value').notNull().default(0),
    unit: text('unit').notNull().default('units'),
    deadline: text('deadline'),
    autoTrack: boolean('auto_track').notNull().default(false),
    subjectId: integer('subject_id').references(() => subjects.id, { onDelete: 'set null' }),
    status: text('status').notNull().default('Active'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('goals_user_id_idx').on(table.userId),
    index('goals_subject_id_idx').on(table.subjectId),
  ],
);

export const usersRelations = relations(users, ({ many }) => ({
  subjects: many(subjects),
  topics: many(topics),
  learningSessions: many(learningSessions),
  revisions: many(revisions),
  revisionLogs: many(revisionLogs),
  goals: many(goals),
}));

export const subjectsRelations = relations(subjects, ({ one, many }) => ({
  user: one(users, { fields: [subjects.userId], references: [users.id] }),
  topics: many(topics),
  sessions: many(learningSessions),
  revisions: many(revisions),
  goals: many(goals),
}));

export const topicsRelations = relations(topics, ({ one, many }) => ({
  user: one(users, { fields: [topics.userId], references: [users.id] }),
  subject: one(subjects, { fields: [topics.subjectId], references: [subjects.id] }),
  sessions: many(learningSessions),
  revisions: many(revisions),
}));

export const learningSessionsRelations = relations(learningSessions, ({ one }) => ({
  user: one(users, { fields: [learningSessions.userId], references: [users.id] }),
  subject: one(subjects, { fields: [learningSessions.subjectId], references: [subjects.id] }),
  topic: one(topics, { fields: [learningSessions.topicId], references: [topics.id] }),
  planBlock: one(studyPlanBlocks, { fields: [learningSessions.planBlockId], references: [studyPlanBlocks.id] }),
}));

export const studyPlanBlocksRelations = relations(studyPlanBlocks, ({ one, many }) => ({
  user: one(users, { fields: [studyPlanBlocks.userId], references: [users.id] }),
  sessions: many(learningSessions),
}));

export const revisionsRelations = relations(revisions, ({ one, many }) => ({
  user: one(users, { fields: [revisions.userId], references: [users.id] }),
  subject: one(subjects, { fields: [revisions.subjectId], references: [subjects.id] }),
  topic: one(topics, { fields: [revisions.topicId], references: [topics.id] }),
  logs: many(revisionLogs),
}));

export const revisionLogsRelations = relations(revisionLogs, ({ one }) => ({
  user: one(users, { fields: [revisionLogs.userId], references: [users.id] }),
  revision: one(revisions, { fields: [revisionLogs.revisionId], references: [revisions.id] }),
}));

export const goalsRelations = relations(goals, ({ one }) => ({
  user: one(users, { fields: [goals.userId], references: [users.id] }),
  subject: one(subjects, { fields: [goals.subjectId], references: [subjects.id] }),
}));
