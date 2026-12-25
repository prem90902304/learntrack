/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Toaster, toast } from 'sonner';
import {
  BarChart3,
  BookOpen,
  Calendar,
  CheckSquare,
  ClipboardList,
  Flame,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  Moon,
  NotebookPen,
  Plus,
  RotateCcw,
  Settings,
  Sun,
  Target,
  X,
} from 'lucide-react';
import {
  auth,
  authFetch,
  createEmailAccount,
  logOut,
  signInWithEmail,
  signInWithGoogle,
} from '@/src/lib/firebase.ts';
import { getLocalTodayDate } from '@/src/lib/utils.ts';
import type {
  AppBootstrapData,
  DifficultyLevel,
  GoalCategory,
  GoalRecord,
  GoalStatus,
  GoalUnit,
  LearningSessionRecord,
  NavSection,
  TopicRecord,
  TopicStatus,
  UnderstandingLevel,
  UserProfile,
} from '@/src/shared/types.ts';
import { Button } from '@/src/components/ui/button.tsx';
import { AuthScreen } from '@/src/components/AuthScreen.tsx';
import { SessionFormModal, type SessionFormPayload } from '@/src/components/SessionFormModal.tsx';
import { DashboardView } from '@/src/components/views/DashboardView.tsx';
import { DailyLearningView } from '@/src/components/views/DailyLearningView.tsx';
import { TodayPlanView } from '@/src/components/views/TodayPlanView.tsx';
import { SubjectsView } from '@/src/components/views/SubjectsView.tsx';
import { TopicsView } from '@/src/components/views/TopicsView.tsx';
import { CalendarView } from '@/src/components/views/CalendarView.tsx';
import { RevisionsView } from '@/src/components/views/RevisionsView.tsx';
import { GoalsView } from '@/src/components/views/GoalsView.tsx';
import { AnalyticsView } from '@/src/components/views/AnalyticsView.tsx';
import { SettingsView } from '@/src/components/views/SettingsView.tsx';
import { NotificationsPanel } from '@/src/components/NotificationsPanel.tsx';

const NAV_ITEMS: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'today-plan', label: "Today's Plan", icon: ClipboardList },
  { id: 'daily-learning', label: 'Daily Learning', icon: NotebookPen },
  { id: 'subjects', label: 'My Subjects', icon: Layers },
  { id: 'topics', label: 'Topic Tracker', icon: CheckSquare },
  { id: 'calendar', label: 'Learning Calendar', icon: Calendar },
  { id: 'revisions', label: 'Revision Tracker', icon: RotateCcw },
  { id: 'goals', label: 'Goals & Targets', icon: Target },
  { id: 'analytics', label: 'Analytics & Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const PAGE_TITLES: Record<NavSection, string> = {
  dashboard: 'Dashboard',
  'today-plan': "Today's Plan",
  'daily-learning': 'Daily Learning',
  subjects: 'My Subjects',
  topics: 'Topic Tracker',
  calendar: 'Learning Calendar',
  revisions: 'Revision Tracker',
  goals: 'Goals & Targets',
  analytics: 'Analytics & Reports',
  settings: 'Settings',
};

export default function App() {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [data, setData] = useState<AppBootstrapData | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeNav, setActiveNav] = useState<NavSection>(() => {
    if (typeof window === 'undefined') return 'dashboard';
    const saved = window.localStorage.getItem('learntrack-active-section');
    return NAV_ITEMS.some((item) => item.id === saved) ? saved as NavSection : 'dashboard';
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [topicFilterSubjectId, setTopicFilterSubjectId] = useState<number | null>(null);
  const [prefillRevisionTopic, setPrefillRevisionTopic] = useState<TopicRecord | null>(null);

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('learntrack-theme') : null;
    return saved === 'light' ? 'light' : 'dark';
  });

  // Session modal state
  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<LearningSessionRecord | null>(null);
  const [sessionDefaultDate, setSessionDefaultDate] = useState<string>(getLocalTodayDate());
  const [sessionInitialValues, setSessionInitialValues] = useState<Partial<SessionFormPayload> | null>(null);
  const [seedingTopics, setSeedingTopics] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem('learntrack-theme', theme);
  }, [theme]);

  useEffect(() => {
    window.localStorage.setItem('learntrack-active-section', activeNav);
  }, [activeNav]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        setData(null);
        setLoadError(null);
      }
    });
    return () => unsubscribe();
  }, []);

  const fetchBootstrap = useCallback(async (silent = false) => {
    if (!auth.currentUser) return;
    if (!silent) setLoading(true);
    setLoadError(null);
    try {
      const today = getLocalTodayDate();
      const res = await authFetch(`/api/bootstrap?today=${encodeURIComponent(today)}`);
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body?.error || 'Failed to load your workspace.');
      }
      const boot = body as AppBootstrapData;
      setData(boot);
      if (!window.localStorage.getItem('learntrack-theme')) {
        setTheme(boot.profile.themePreference === 'light' ? 'light' : 'dark');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to connect to the server.';
      setLoadError(message);
      if (silent) toast.error(message);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authReady && authUser) {
      fetchBootstrap(false);
    }
  }, [authReady, authUser, fetchBootstrap]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user') return;
      setAuthError('Sign-in failed. Please allow pop-ups and try again.');
    }
  };

  const handleEmailSignIn = async (email: string, password: string) => {
    setAuthError(null);
    try {
      await signInWithEmail(email, password);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        setAuthError('Email or password is incorrect.');
      } else if (code === 'auth/too-many-requests') {
        setAuthError('Too many attempts. Try again later.');
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError('Email and password sign-in is not enabled for this project.');
      } else {
        setAuthError('Could not sign in. Please try again.');
      }
    }
  };

  const handleEmailCreate = async (email: string, password: string) => {
    setAuthError(null);
    try {
      await createEmailAccount(email, password);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/email-already-in-use') {
        setAuthError('An account already uses this email. Sign in instead.');
      } else if (code === 'auth/weak-password') {
        setAuthError('Choose a password with at least 6 characters.');
      } else if (code === 'auth/invalid-email') {
        setAuthError('Enter a valid email address.');
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError('Email and password accounts are not enabled for this project.');
      } else {
        setAuthError('Could not create your account. Please try again.');
      }
    }
  };

  const handleSignOut = async () => {
    await logOut();
    setActiveNav('dashboard');
    setData(null);
    toast.success('Signed out.');
  };

  const handleToggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (authUser && data) {
      authFetch('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({ themePreference: next }),
      }).catch(() => {});
    }
  };

  const mutateApi = async (
    url: string,
    options: RequestInit,
    successMsg?: string,
  ): Promise<boolean> => {
    try {
      const res = await authFetch(url, options);
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(body?.error || 'Request failed.');
        return false;
      }
      if (successMsg) toast.success(successMsg);
      await fetchBootstrap(true);
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Network error. Please try again.');
      return false;
    }
  };

  const handleOpenLogSession = (date?: string, initialValues?: Partial<SessionFormPayload>) => {
    setEditingSession(null);
    setSessionInitialValues(initialValues ?? null);
    setSessionDefaultDate(date || data?.todayDate || getLocalTodayDate());
    setSessionModalOpen(true);
  };

  const handleOpenEditSession = (session: LearningSessionRecord) => {
    setEditingSession(session);
    setSessionInitialValues(null);
    setSessionDefaultDate(session.sessionDate);
    setSessionModalOpen(true);
  };

  const handleLogPlanBlock = (
    block: AppBootstrapData['studyPlan'][number],
    durationMinutes?: number,
  ) => {
    const title = block.title.toLowerCase();
    const subject = title.includes('data structures')
      ? data?.subjects.find((item) => item.name.toLowerCase().includes('data structures'))
      : title.includes('java')
        ? data?.subjects.find((item) => item.name.toLowerCase() === 'java')
        : title.includes('sql')
          ? data?.subjects.find((item) => item.name.toLowerCase() === 'sql')
          : title.includes('aptitude')
            ? data?.subjects.find((item) => item.name.toLowerCase() === 'aptitude')
            : data?.subjects.find((item) => item.name.toLowerCase().includes('interview preparation'));

    handleOpenLogSession(data?.todayDate, {
      subjectId: subject?.id,
      topicId: null,
      planBlockId: block.id,
      topicName: block.title,
      description: block.description,
      durationMinutes: durationMinutes ?? block.durationMinutes,
      status: 'Completed',
    });
  };

  const handleSavePlanBlock = (
    id: number | null,
    payload: { title: string; description: string; durationMinutes: number },
  ) => mutateApi(
    id === null ? '/api/study-plan' : `/api/study-plan/${id}`,
    { method: id === null ? 'POST' : 'PATCH', body: JSON.stringify(payload) },
    id === null ? 'Plan block added.' : 'Plan block updated.',
  );

  const handleDeletePlanBlock = (block: AppBootstrapData['studyPlan'][number]) =>
    mutateApi(`/api/study-plan/${block.id}`, { method: 'DELETE' }, 'Plan block deleted.');

  const handleSaveSession = async (payload: SessionFormPayload, id?: number) => {
    const today = encodeURIComponent(getLocalTodayDate());
    if (id) {
      await mutateApi(
        `/api/sessions/${id}?today=${today}`,
        { method: 'PATCH', body: JSON.stringify(payload) },
        'Learning session updated.',
      );
    } else {
      await mutateApi(
        `/api/sessions?today=${today}`,
        { method: 'POST', body: JSON.stringify(payload) },
        'Learning session logged.',
      );
    }
  };

  const handleDeleteSession = async (id: number) => {
    await mutateApi(`/api/sessions/${id}`, { method: 'DELETE' }, 'Session deleted.');
  };

  const handleSeedTopics = async () => {
    setSeedingTopics(true);
    try {
      const res = await authFetch('/api/subjects/seed-starter-topics', { method: 'POST' });
      const body = await res.json();
      if (!res.ok) {
        toast.error(body?.error || 'Failed to add starter topics.');
        return;
      }
      if (body.addedCount > 0) {
        toast.success(`Added ${body.addedCount} starter syllabus topics.`);
      } else {
        toast.info('All starter topics are already in your workspace.');
      }
      await fetchBootstrap(true);
    } catch {
      toast.error('Failed to add starter topics.');
    } finally {
      setSeedingTopics(false);
    }
  };

  const handleCreateSubject = async (payload: { name: string; description: string; color: string }) => {
    await mutateApi(
      '/api/subjects',
      { method: 'POST', body: JSON.stringify(payload) },
      'Subject created.',
    );
  };

  const handleUpdateSubject = async (
    id: number,
    payload: { name: string; description: string; color: string },
  ) => {
    await mutateApi(
      `/api/subjects/${id}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      'Subject updated.',
    );
  };

  const handleDeleteSubject = async (id: number) => {
    await mutateApi(`/api/subjects/${id}`, { method: 'DELETE' }, 'Subject deleted.');
  };

  const handleCreateTopic = async (payload: {
    subjectId: number;
    name: string;
    status: TopicStatus;
    difficulty: DifficultyLevel;
    understanding: UnderstandingLevel;
    notes: string;
  }) => {
    await mutateApi(
      `/api/topics?today=${encodeURIComponent(getLocalTodayDate())}`,
      { method: 'POST', body: JSON.stringify(payload) },
      'Topic added.',
    );
  };

  const handleUpdateTopic = async (
    id: number,
    payload: Partial<{
      subjectId: number;
      name: string;
      status: TopicStatus;
      difficulty: DifficultyLevel;
      understanding: UnderstandingLevel;
      notes: string;
    }>,
  ) => {
    await mutateApi(
      `/api/topics/${id}?today=${encodeURIComponent(getLocalTodayDate())}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      'Topic updated.',
    );
  };

  const handleDeleteTopic = async (id: number) => {
    await mutateApi(`/api/topics/${id}`, { method: 'DELETE' }, 'Topic deleted.');
  };

  const handleCreateRevision = async (payload: {
    subjectId: number;
    topicId: number | null;
    topicName: string;
    scheduledDate: string;
    notes: string;
  }) => {
    await mutateApi(
      '/api/revisions',
      { method: 'POST', body: JSON.stringify(payload) },
      'Revision scheduled.',
    );
  };

  const handleCompleteRevision = async (
    id: number,
    payload: {
      revisedDate: string;
      confidence: UnderstandingLevel;
      notes: string;
      scheduleNext: boolean;
      nextScheduledDate?: string;
    },
  ) => {
    await mutateApi(
      `/api/revisions/${id}/complete`,
      { method: 'POST', body: JSON.stringify(payload) },
      'Revision recorded.',
    );
  };

  const handleDeleteRevision = async (id: number) => {
    await mutateApi(`/api/revisions/${id}`, { method: 'DELETE' }, 'Revision removed.');
  };

  const handleCreateGoal = async (payload: {
    title: string;
    category: GoalCategory;
    targetValue: number;
    currentValue: number;
    unit: GoalUnit;
    deadline: string | null;
    autoTrack: boolean;
    subjectId: number | null;
    status: GoalStatus;
  }) => {
    await mutateApi('/api/goals', { method: 'POST', body: JSON.stringify(payload) }, 'Goal created.');
  };

  const handleUpdateGoal = (
    id: number,
    payload: Partial<{
      title: string;
      category: GoalCategory;
      targetValue: number;
      currentValue: number;
      unit: GoalUnit;
      deadline: string | null;
      autoTrack: boolean;
      subjectId: number | null;
      status: GoalStatus;
    }>,
  ) => mutateApi(`/api/goals/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }, 'Goal updated.');

  const handleLogGoalTime = (goal: GoalRecord, durationMinutes: number) => {
    const subjectId = goal.subjectId ?? data?.subjects[0]?.id;
    if (!subjectId || !data) {
      toast.error('Add a subject before logging goal timer time.');
      return Promise.resolve(false);
    }
    const now = new Date();
    const startTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const payload: SessionFormPayload = {
      subjectId,
      topicId: null,
      planBlockId: null,
      sessionDate: data.todayDate,
      topicName: goal.title,
      subtopics: '',
      description: `Logged from goal timer: ${goal.title}`,
      startTime,
      durationMinutes,
      problemsSolved: 0,
      difficulty: 'Medium',
      understanding: 'Intermediate',
      status: 'Completed',
      personalNotes: '',
      improvementNotes: '',
    };
    return mutateApi(
      `/api/sessions?today=${encodeURIComponent(data.todayDate)}`,
      { method: 'POST', body: JSON.stringify(payload) },
      `${durationMinutes} min logged from goal timer.`,
    );
  };

  const handleDeleteGoal = async (id: number) => {
    await mutateApi(`/api/goals/${id}`, { method: 'DELETE' }, 'Goal deleted.');
  };

  const handleUpdateProfile = async (
    payload: Partial<Pick<UserProfile, 'displayName' | 'dailyStudyTargetMinutes' | 'dailyProblemsTarget' | 'themePreference'>>,
  ) => {
    await mutateApi(
      '/api/profile',
      { method: 'PATCH', body: JSON.stringify(payload) },
      'Preferences saved.',
    );
  };

  const handleResetData = async () => {
    await mutateApi(
      '/api/settings/reset-data',
      { method: 'POST' },
      'All learning data has been reset.',
    );
  };

  const navigateTo = (section: NavSection) => {
    setActiveNav(section);
    setMobileMenuOpen(false);
    if (section !== 'topics') {
      setTopicFilterSubjectId(null);
    }
  };

  // Loading auth initialization
  if (!authReady) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <div className="h-4 w-4 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          <span>Loading LearnTrack...</span>
        </div>
      </div>
    );
  }

  // Unauthenticated view
  if (!authUser) {
    return (
      <>
        <Toaster theme={theme} position="bottom-right" richColors />
        <AuthScreen
          onSignIn={handleSignIn}
          onEmailSignIn={handleEmailSignIn}
          onEmailCreate={handleEmailCreate}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          error={authError}
        />
      </>
    );
  }

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex h-15 items-center justify-between px-5 border-b border-sidebar-border shrink-0">
        <button
          type="button"
          onClick={() => navigateTo('dashboard')}
          className="flex items-center gap-2.5 cursor-pointer"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shrink-0">
            <BookOpen className="h-4 w-4" />
          </div>
          <span className="font-display text-base font-semibold tracking-tight text-foreground">
            LearnTrack
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1 text-muted-foreground hover:text-foreground cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation list */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5" aria-label="Primary">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.id;
          const overdueCount = item.id === 'revisions' ? data?.stats.overdueRevisionsCount ?? 0 : 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateTo(item.id)}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-accent text-accent-foreground'
                  : 'text-muted-foreground hover:bg-secondary/70 hover:text-foreground'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {overdueCount > 0 && (
                <span className="font-mono text-[11px] font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                  {overdueCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Account footer */}
      <div className="border-t border-sidebar-border p-3 shrink-0 space-y-2">
        <div className="flex items-center gap-2.5 px-2 py-1">
          <div className="h-8 w-8 rounded-lg bg-secondary flex items-center justify-center font-display text-xs font-semibold text-foreground shrink-0">
            {(data?.profile.displayName || authUser.displayName || authUser.email || 'L')
              .charAt(0)
              .toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-foreground truncate">
              {data?.profile.displayName || authUser.displayName || 'Learner'}
            </p>
            <p className="text-[11px] text-muted-foreground truncate">{authUser.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium text-muted-foreground hover:bg-secondary/70 hover:text-foreground transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background text-foreground flex">
      <Toaster theme={theme} position="bottom-right" richColors />

      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[248px] shrink-0 border-r border-sidebar-border bg-sidebar sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-[264px] max-w-[82vw] bg-sidebar border-r border-sidebar-border h-full z-10">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Top Header */}
        <header className="sticky top-0 z-30 h-15 border-b border-border bg-background/90 backdrop-blur-md px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="font-display text-lg font-semibold tracking-tight truncate">
              {PAGE_TITLES[activeNav]}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {data && (
              <div className="hidden md:flex items-center gap-1.5 mr-2 text-xs text-muted-foreground font-mono tabular-nums whitespace-nowrap">
                <Flame className="h-3.5 w-3.5 text-amber-500" />
                <span>{data.stats.currentStreak}d streak</span>
                <span aria-hidden="true">·</span>
                <span>
                  {data.stats.totalLearningDays > 0
                    ? `Day ${data.stats.totalLearningDays}`
                    : 'Day 0'}
                </span>
              </div>
            )}
            {data && <NotificationsPanel data={data} onNavigate={navigateTo} />}
            <Button
              variant="ghost"
              size="icon"
              onClick={handleToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button size="sm" onClick={() => handleOpenLogSession()} disabled={!data}>
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Log Session</span>
              <span className="sm:hidden">Log</span>
            </Button>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {loading && !data ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
                {Array.from({ length: 7 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-24 rounded-xl border border-border bg-card animate-pulse"
                  />
                ))}
              </div>
              <div className="grid lg:grid-cols-12 gap-4">
                <div className="lg:col-span-8 h-72 rounded-xl border border-border bg-card animate-pulse" />
                <div className="lg:col-span-4 h-72 rounded-xl border border-border bg-card animate-pulse" />
              </div>
            </div>
          ) : loadError && !data ? (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-center space-y-3 max-w-md mx-auto mt-12">
              <h2 className="font-display text-base font-semibold text-foreground">
                Unable to load your workspace
              </h2>
              <p className="text-xs text-muted-foreground">{loadError}</p>
              <Button size="sm" onClick={() => fetchBootstrap(false)}>
                Try Again
              </Button>
            </div>
          ) : data ? (
            <>
              {activeNav === 'dashboard' && (
                <DashboardView
                  data={data}
                  onLogSession={handleOpenLogSession}
                  onNavigate={navigateTo}
                  onSeedTopics={handleSeedTopics}
                  seedingTopics={seedingTopics}
                />
              )}
              {activeNav === 'today-plan' && (
                <TodayPlanView
                  studyPlan={data.studyPlan}
                  sessions={data.sessions}
                  todayDate={data.todayDate}
                  userUid={data.profile.uid}
                  onLogBlock={handleLogPlanBlock}
                  onSaveBlock={handleSavePlanBlock}
                  onDeleteBlock={handleDeletePlanBlock}
                />
              )}
              {activeNav === 'daily-learning' && (
                <DailyLearningView
                  sessions={data.sessions}
                  subjects={data.subjects}
                  studyPlan={data.studyPlan}
                  todayDate={data.todayDate}
                  onAddSession={handleOpenLogSession}
                  onEditSession={handleOpenEditSession}
                  onDeleteSession={handleDeleteSession}
                />
              )}
              {activeNav === 'subjects' && (
                <SubjectsView
                  subjects={data.subjects}
                  onCreateSubject={handleCreateSubject}
                  onUpdateSubject={handleUpdateSubject}
                  onDeleteSubject={handleDeleteSubject}
                  onSeedTopics={handleSeedTopics}
                  seedingTopics={seedingTopics}
                  onOpenSubjectTopics={(subjId) => {
                    setTopicFilterSubjectId(subjId);
                    setActiveNav('topics');
                  }}
                />
              )}
              {activeNav === 'topics' && (
                <TopicsView
                  topics={data.topics}
                  subjects={data.subjects}
                  initialSubjectId={topicFilterSubjectId}
                  onCreateTopic={handleCreateTopic}
                  onUpdateTopic={handleUpdateTopic}
                  onDeleteTopic={handleDeleteTopic}
                  onQuickScheduleRevision={(topic) => {
                    setPrefillRevisionTopic(topic);
                    setActiveNav('revisions');
                  }}
                  onSeedTopics={handleSeedTopics}
                  seedingTopics={seedingTopics}
                />
              )}
              {activeNav === 'calendar' && (
                <CalendarView
                  sessions={data.sessions}
                  stats={data.stats}
                  todayDate={data.todayDate}
                  onLogSession={handleOpenLogSession}
                  onEditSession={handleOpenEditSession}
                />
              )}
              {activeNav === 'revisions' && (
                <RevisionsView
                  revisions={data.revisions}
                  subjects={data.subjects}
                  topics={data.topics}
                  todayDate={data.todayDate}
                  prefillTopic={prefillRevisionTopic}
                  onClearPrefillTopic={() => setPrefillRevisionTopic(null)}
                  onCreateRevision={handleCreateRevision}
                  onCompleteRevision={handleCompleteRevision}
                  onDeleteRevision={handleDeleteRevision}
                />
              )}
              {activeNav === 'goals' && (
                <GoalsView
                  uid={authUser.uid}
                  goals={data.goals}
                  subjects={data.subjects}
                  onCreateGoal={handleCreateGoal}
                  onUpdateGoal={handleUpdateGoal}
                  onDeleteGoal={handleDeleteGoal}
                  onLogGoalTime={handleLogGoalTime}
                />
              )}
              {activeNav === 'analytics' && <AnalyticsView data={data} />}
              {activeNav === 'settings' && (
                <SettingsView
                  data={data}
                  theme={theme}
                  onToggleTheme={handleToggleTheme}
                  onUpdateProfile={handleUpdateProfile}
                  onSeedTopics={handleSeedTopics}
                  onResetData={handleResetData}
                  onSignOut={handleSignOut}
                  seedingTopics={seedingTopics}
                />
              )}
            </>
          ) : null}
        </main>
      </div>

      {/* Global Session Create/Edit Modal */}
      {data && (
        <SessionFormModal
          open={sessionModalOpen}
          onOpenChange={setSessionModalOpen}
          subjects={data.subjects}
          topics={data.topics}
          sessions={data.sessions}
          editingSession={editingSession}
          defaultDate={sessionDefaultDate}
          initialValues={sessionInitialValues ?? undefined}
          onSubmit={handleSaveSession}
        />
      )}
    </div>
  );
}
