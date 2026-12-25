import { useState } from 'react';
import { BookOpen, Calendar, Flame, LineChart, Moon, Sun } from 'lucide-react';
import { Button } from '@/src/components/ui/button.tsx';
import { Input, Label } from '@/src/components/ui/controls.tsx';

interface AuthScreenProps {
  onSignIn: () => Promise<void>;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailCreate: (email: string, password: string) => Promise<void>;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  error: string | null;
}

export function AuthScreen({ onSignIn, onEmailSignIn, onEmailCreate, theme, onToggleTheme, error }: AuthScreenProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [isCreatingAccount, setIsCreatingAccount] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleClick = async () => {
    setSigningIn(true);
    try {
      await onSignIn();
    } finally {
      setSigningIn(false);
    }
  };

  const handleEmailSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSigningIn(true);
    try {
      if (isCreatingAccount) {
        await onEmailCreate(email.trim(), password);
      } else {
        await onEmailSignIn(email.trim(), password);
      }
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-dvh bg-background text-foreground grid lg:h-dvh lg:min-h-0 lg:grid-cols-12 lg:overflow-hidden">
      {/* Left editorial visual panel */}
      <div className="relative hidden lg:flex lg:col-span-6 xl:col-span-7 overflow-hidden bg-slate-900">
        <img
          src="/src/assets/images/auth_study_editorial_1798124324820.jpg"
          alt="Focused evening study desk with notebook and laptop"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/20" />
        <div className="absolute inset-x-0 bottom-0 p-10 xl:p-14 text-white">
          <div className="font-display text-sm font-medium tracking-wide text-white/80 mb-3">
            LearnTrack
          </div>
          <h1 className="font-display text-3xl xl:text-4xl font-semibold tracking-tight leading-tight max-w-lg mb-4">
            A structured journal for daily study and placement preparation.
          </h1>
          <p className="text-sm text-white/75 max-w-md leading-relaxed">
            Log sessions, organize every subject and topic, maintain honest streaks, schedule spaced
            revisions, and export weekly and monthly progress reports from one calm workspace.
          </p>
        </div>
      </div>

      {/* Right sign-in panel */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-between p-6 sm:p-10 lg:min-h-0 lg:p-8 xl:p-10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <BookOpen className="h-4 w-4" />
            </div>
            <span className="font-display text-lg font-semibold tracking-tight">LearnTrack</span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
        </div>

        <div className="my-8 mx-auto w-full max-w-sm lg:my-0">
          <h2 className="font-display text-2xl font-semibold tracking-tight mb-2">
            Sign in to your workspace
          </h2>
          <p className="text-sm text-muted-foreground mb-7 leading-relaxed">
            Your subjects, topics, study logs, revisions, goals, and analytics are stored privately
            per account and persist across sessions.
          </p>

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-600 dark:text-rose-400"
            >
              {error}
            </div>
          )}

          <Button
            onClick={handleClick}
            disabled={signingIn}
            size="lg"
            className="w-full justify-center gap-3 h-11"
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="currentColor"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="currentColor"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
              />
              <path
                fill="currentColor"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            {signingIn ? 'Signing in...' : 'Continue with Google'}
          </Button>

          <div className="my-5 flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground/75">
            <div className="h-px flex-1 bg-border" />
            <span>or use email</span>
            <div className="h-px flex-1 bg-border" />
          </div>

          <form onSubmit={handleEmailSubmit} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="login-email" className="text-xs text-foreground/80">Email address</Label>
              <Input
                id="login-email"
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                disabled={signingIn}
                className="h-11 rounded-xl px-3.5 focus-visible:ring-primary/40"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="login-password" className="text-xs text-foreground/80">Password</Label>
              <Input
                id="login-password"
                type="password"
                placeholder="Enter your password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                disabled={signingIn}
                className="h-11 rounded-xl px-3.5 focus-visible:ring-primary/40"
              />
            </div>
            <Button
              type="submit"
              disabled={signingIn}
              variant="secondary"
              className="mt-1 h-11 w-full rounded-xl font-semibold"
            >
              {signingIn
                ? isCreatingAccount ? 'Creating account...' : 'Signing in...'
                : isCreatingAccount ? 'Create account' : 'Sign in with email'}
            </Button>
          </form>

          <p className="mt-3 text-center text-xs text-muted-foreground">
            {isCreatingAccount ? 'Already have an account?' : 'New to LearnTrack?'}{' '}
            <button
              type="button"
              className="font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
              onClick={() => setIsCreatingAccount((current) => !current)}
              disabled={signingIn}
            >
              {isCreatingAccount ? 'Sign in' : 'Create an account'}
            </button>
          </p>

          <div className="mt-5 pt-4 border-t border-border space-y-3 text-xs text-muted-foreground">
            <div className="flex items-start gap-2.5">
              <Flame className="h-3.5 w-3.5 mt-0.5 text-primary shrink-0" />
              <span>Accurate learning day numbers, consecutive streaks, and monthly consistency.</span>
            </div>
            <div className="flex items-start gap-2.5">
              <Calendar className="h-3.5 w-3.5 mt-0.5 text-primary shrink-0" />
              <span>Contribution heatmap and monthly calendar tied to real logged sessions.</span>
            </div>
            <div className="flex items-start gap-2.5">
              <LineChart className="h-3.5 w-3.5 mt-0.5 text-primary shrink-0" />
              <span>Weekly comparisons, subject distribution charts, and CSV report exports.</span>
            </div>
          </div>
        </div>

        <div className="text-xs text-muted-foreground">
          LearnTrack · Personal Learning Progress Tracker
        </div>
      </div>
    </div>
  );
}
