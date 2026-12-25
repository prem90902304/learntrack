export type DifficultyLevel = 'Easy' | 'Medium' | 'Hard';
export type UnderstandingLevel = 'Beginner' | 'Intermediate' | 'Good' | 'Mastered';
export type SessionStatus = 'Completed' | 'In Progress' | 'Needs Revision';
export type TopicStatus = 'Not Started' | 'In Progress' | 'Completed' | 'Needs Revision';
export type RevisionStatus = 'Pending' | 'Revised';
export type GoalStatus = 'Active' | 'Completed' | 'Paused';
export type GoalCategory =
  | 'Daily Study Hours'
  | 'Daily Problems'
  | 'Topic Completion'
  | 'Problem Solving'
  | 'Subject Hours'
  | 'Custom';
export type GoalUnit = 'hours' | 'minutes' | 'problems' | 'topics' | 'days' | 'units';

export type NavSection =
  | 'dashboard'
  | 'today-plan'
  | 'daily-learning'
  | 'subjects'
  | 'topics'
  | 'calendar'
  | 'revisions'
  | 'goals'
  | 'analytics'
  | 'settings';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  dailyStudyTargetMinutes: number;
  dailyProblemsTarget: number;
  themePreference: 'dark' | 'light';
  createdAt: string;
}

export interface SubjectRecord {
  id: number;
  name: string;
  description: string;
  color: string;
  isDefault: boolean;
  totalTopics: number;
  completedTopics: number;
  inProgressTopics: number;
  pendingTopics: number;
  revisionTopics: number;
  completionPercentage: number;
  totalMinutes: number;
  totalProblems: number;
  sessionCount: number;
  createdAt: string;
}

export interface TopicRecord {
  id: number;
  subjectId: number;
  subjectName: string;
  subjectColor: string;
  name: string;
  status: TopicStatus;
  difficulty: DifficultyLevel;
  understanding: UnderstandingLevel;
  notes: string;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LearningSessionRecord {
  id: number;
  subjectId: number;
  subjectName: string;
  subjectColor: string;
  topicId: number | null;
  planBlockId: number | null;
  sessionDate: string;
  learningDayNumber: number;
  topicName: string;
  subtopics: string;
  description: string;
  startTime: string;
  durationMinutes: number;
  problemsSolved: number;
  difficulty: DifficultyLevel;
  understanding: UnderstandingLevel;
  status: SessionStatus;
  personalNotes: string;
  improvementNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface RevisionLogRecord {
  id: number;
  revisionId: number;
  revisedDate: string;
  confidence: UnderstandingLevel;
  notes: string;
  createdAt: string;
}

export interface RevisionRecord {
  id: number;
  subjectId: number;
  subjectName: string;
  subjectColor: string;
  topicId: number | null;
  topicName: string;
  scheduledDate: string;
  status: RevisionStatus;
  revisionCount: number;
  lastRevisedDate: string | null;
  notes: string;
  createdAt: string;
  isOverdue: boolean;
  logs: RevisionLogRecord[];
}

export interface GoalRecord {
  id: number;
  title: string;
  category: GoalCategory;
  targetValue: number;
  currentValue: number;
  computedValue: number;
  unit: GoalUnit;
  deadline: string | null;
  autoTrack: boolean;
  subjectId: number | null;
  subjectName: string | null;
  status: GoalStatus;
  completionPercentage: number;
  createdAt: string;
  updatedAt: string;
}

export interface StudyPlanBlockRecord {
  id: number;
  title: string;
  description: string;
  durationMinutes: number;
  sortOrder: number;
  cadence: string;
  active: boolean;
}

export interface DashboardStats {
  totalLearningDays: number;
  currentStreak: number;
  longestStreak: number;
  totalStudyMinutes: number;
  totalStudyHours: number;
  totalTopics: number;
  totalTopicsCompleted: number;
  totalProblemsSolved: number;
  overallProgressPercentage: number;
  totalInactiveDaysThisMonth: number;
  monthlyConsistencyPercentage: number;
  overdueRevisionsCount: number;
  upcomingRevisionsCount: number;
  todayStudyMinutes: number;
  todayProblemsSolved: number;
  todaySessionsCount: number;
  dailyStudyTargetMinutes: number;
  dailyProblemsTarget: number;
}

export interface WeeklyStudyPoint {
  date: string;
  label: string;
  minutes: number;
  hours: number;
  problems: number;
  sessions: number;
}

export interface MonthlyActivityPoint {
  month: string;
  hours: number;
  minutes: number;
  activeDays: number;
  problems: number;
  topicsCompleted: number;
}

export interface SubjectDistributionPoint {
  subjectId: number;
  name: string;
  color: string;
  minutes: number;
  hours: number;
  sessions: number;
  problems: number;
  percentage: number;
}

export interface HeatmapDay {
  date: string;
  minutes: number;
  sessions: number;
  problems: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface WeeklyReport {
  startDate: string;
  endDate: string;
  activeDays: number;
  totalMinutes: number;
  totalHours: number;
  topicsCompleted: number;
  problemsSolved: number;
  prevWeekHours: number;
  prevWeekActiveDays: number;
  prevWeekProblems: number;
  prevWeekTopicsCompleted: number;
  hoursDeltaPercent: number;
  problemsDeltaPercent: number;
  subjectPerformance: {
    subjectName: string;
    color: string;
    minutes: number;
    hours: number;
    problems: number;
    sessions: number;
  }[];
  dailyBreakdown: WeeklyStudyPoint[];
}

export interface MonthlyReport {
  monthKey: string;
  monthLabel: string;
  totalMinutes: number;
  totalHours: number;
  activeDays: number;
  elapsedDays: number;
  inactiveDays: number;
  consistencyPercentage: number;
  topicsCompleted: number;
  problemsSolved: number;
  progressPercentage: number;
  achievements: string[];
  improvementAreas: string[];
  subjectBreakdown: {
    subjectName: string;
    color: string;
    hours: number;
    problems: number;
    completionPercentage: number;
  }[];
}

export interface AppBootstrapData {
  profile: UserProfile;
  subjects: SubjectRecord[];
  topics: TopicRecord[];
  sessions: LearningSessionRecord[];
  revisions: RevisionRecord[];
  goals: GoalRecord[];
  studyPlan: StudyPlanBlockRecord[];
  stats: DashboardStats;
  weeklyChart: WeeklyStudyPoint[];
  monthlyChart: MonthlyActivityPoint[];
  subjectDistribution: SubjectDistributionPoint[];
  heatmap: HeatmapDay[];
  weeklyReport: WeeklyReport;
  monthlyReport: MonthlyReport;
  todayDate: string;
}

export const DEFAULT_STUDY_PLAN: Omit<StudyPlanBlockRecord, 'id'>[] = [
  {
    title: 'Data Structures & Algorithms',
    description: 'Practice problems and patterns',
    durationMinutes: 60,
    sortOrder: 1,
    cadence: 'daily',
    active: true,
  },
  {
    title: 'Java',
    description: 'Core concepts and coding',
    durationMinutes: 45,
    sortOrder: 2,
    cadence: 'daily',
    active: true,
  },
  {
    title: 'SQL / DBMS',
    description: 'Queries, joins, and fundamentals',
    durationMinutes: 30,
    sortOrder: 3,
    cadence: 'daily',
    active: true,
  },
  {
    title: 'Aptitude & reasoning',
    description: 'Timed question practice',
    durationMinutes: 30,
    sortOrder: 4,
    cadence: 'daily',
    active: true,
  },
  {
    title: 'Review and notes',
    description: 'Recall key ideas and plan next steps',
    durationMinutes: 15,
    sortOrder: 5,
    cadence: 'daily',
    active: true,
  },
];

export const DEFAULT_SUBJECTS: { name: string; color: string; description: string }[] = [
  { name: 'Java', color: '#5B7CFA', description: 'Core Java, OOP, Collections, Streams, Concurrency' },
  { name: 'Data Structures and Algorithms', color: '#38BDF8', description: 'Arrays, Trees, Graphs, Dynamic Programming' },
  { name: 'Aptitude', color: '#10B981', description: 'Quantitative aptitude, probability, percentages' },
  { name: 'Logical Reasoning', color: '#F59E0B', description: 'Puzzles, syllogisms, arrangements, sequences' },
  { name: 'Verbal Ability', color: '#A78BFA', description: 'Reading comprehension, grammar, vocabulary' },
  { name: 'SQL', color: '#14B8A6', description: 'Joins, subqueries, indexing, window functions' },
  { name: 'DBMS', color: '#6366F1', description: 'Normalization, transactions, ACID, B-trees' },
  { name: 'Operating Systems', color: '#F97316', description: 'Processes, threads, scheduling, deadlocks, memory' },
  { name: 'Computer Networks', color: '#06B6D4', description: 'OSI model, TCP/IP, HTTP, DNS, routing' },
  { name: 'Software Development', color: '#84CC16', description: 'Git, APIs, testing, system design, clean code' },
  { name: 'Interview Preparation', color: '#EC4899', description: 'HR answers, resume projects, mock interviews' },
];
