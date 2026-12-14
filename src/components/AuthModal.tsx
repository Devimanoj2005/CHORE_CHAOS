import { useState, type FormEvent } from 'react';
import { X, Mail, Lock, Sparkles, ArrowLeft, Info } from 'lucide-react';
import { auth, loginWithEmail, registerWithEmail, resetPassword, signInWithGoogle } from '../lib/firebase';
import { ChoreChaosLogo } from './Artwork';

interface AuthModalProps {
  initialMode: 'login' | 'register';
  onClose: () => void;
}

export function AuthModal({ initialMode, onClose }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  const projectId = auth.app.options.projectId || 'your Firebase project';

  const handleGoogleSignIn = async () => {
    setError('');
    setInfoMessage('');
    setLoading(true);
    try {
      await signInWithGoogle();
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      if (msg.includes('unauthorized-domain')) {
        setError(
          `Add "${window.location.hostname}" under Firebase Console (${projectId}) -> Authentication -> Settings -> Authorized domains.`,
        );
      } else {
        setError(msg.replace('Firebase: ', ''));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }

    if (mode === 'forgot') {
      setLoading(true);
      try {
        await resetPassword(email.trim());
        setInfoMessage('Password reset email sent! Check your inbox.');
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Could not send reset email.';
        setError(msg.replace('Firebase: ', ''));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (mode === 'register' && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'register') {
        await registerWithEmail(email.trim(), password);
      } else {
        await loginWithEmail(email.trim(), password);
      }
      onClose();
    } catch (err: unknown) {
      const raw = err instanceof Error ? err.message : 'Authentication failed.';
      if (raw.includes('operation-not-allowed')) {
        setError(
          `Email/Password sign-in is not yet enabled in Firebase Console (${projectId}) under Authentication -> Sign-in method.`,
        );
      } else {
        setError(raw.replace('Firebase: ', ''));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="chaos-card w-full max-w-md rounded-3xl p-6 sm:p-8 relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close authentication modal"
          className="absolute right-4 top-4 h-10 w-10 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-purple-200 transition-colors"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-6">
          <ChoreChaosLogo />
          <h2 className="font-display text-2xl font-bold text-white mt-4">
            {mode === 'login'
              ? 'Welcome Back, Hero!'
              : mode === 'register'
              ? 'Create Your Hero Account'
              : 'Reset Your Password'}
          </h2>
          <p className="text-sm text-purple-200/75 mt-1">
            {mode === 'forgot'
              ? 'Enter your email and we will send a recovery link.'
              : 'Join multiplayer chore rooms, boss battles, and live leaderboards.'}
          </p>
        </div>

        {mode !== 'forgot' && (
          <>
            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleSignIn}
              className="w-full flex items-center justify-center gap-3 rounded-2xl bg-white text-[#1E0845] font-bold py-3 px-4 text-sm hover:bg-purple-50 transition-colors disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4 text-[#8B35FF]" />
              Continue with Google
            </button>

            <div className="my-5 flex items-center gap-3 text-xs text-purple-200/50">
              <div className="h-px flex-1 bg-purple-400/20" />
              <span>or with email</span>
              <div className="h-px flex-1 bg-purple-400/20" />
            </div>
          </>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-purple-200 mb-1.5">Email Address</label>
            <div className="relative">
              <Mail className="h-4 w-4 text-purple-300/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="hero@chorechaos.app"
                className="w-full rounded-xl bg-[#160530]/90 border border-purple-400/25 pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-purple-300/40 focus:outline-none focus:border-[#FF8A24]"
              />
            </div>
          </div>

          {mode !== 'forgot' && (
            <div>
              <label className="block text-xs font-semibold text-purple-200 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="h-4 w-4 text-purple-300/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full rounded-xl bg-[#160530]/90 border border-purple-400/25 pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-purple-300/40 focus:outline-none focus:border-[#FF8A24]"
                />
              </div>
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold text-purple-200 mb-1.5">Confirm Password</label>
              <div className="relative">
                <Lock className="h-4 w-4 text-purple-300/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat password"
                  className="w-full rounded-xl bg-[#160530]/90 border border-purple-400/25 pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-purple-300/40 focus:outline-none focus:border-[#FF8A24]"
                />
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-400/30 p-3 text-xs text-rose-200 leading-relaxed">
              {error}
            </div>
          )}

          {infoMessage && (
            <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/30 p-3 text-xs text-emerald-200 flex items-center gap-2">
              <Info className="h-4 w-4 shrink-0" />
              <span>{infoMessage}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-chaos-orange w-full rounded-xl py-3 text-sm font-bold text-white disabled:opacity-60"
          >
            {loading
              ? 'Connecting...'
              : mode === 'login'
              ? 'Sign In'
              : mode === 'register'
              ? 'Create Account'
              : 'Send Reset Link'}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between text-xs text-purple-200/80">
          {mode === 'login' && (
            <>
              <button
                type="button"
                onClick={() => {
                  setMode('forgot');
                  setError('');
                }}
                className="hover:text-white underline underline-offset-4"
              >
                Forgot password?
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className="font-semibold text-[#FFB02E] hover:text-white"
              >
                Need an account? Sign up
              </button>
            </>
          )}
          {mode === 'register' && (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className="mx-auto font-semibold text-[#FFB02E] hover:text-white"
            >
              Already have an account? Sign in
            </button>
          )}
          {mode === 'forgot' && (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className="inline-flex items-center gap-1.5 text-purple-200 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Sign In
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
