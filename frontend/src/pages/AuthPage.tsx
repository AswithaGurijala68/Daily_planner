import { Eye, EyeOff, KeyRound, Lock, Mail, Sparkles, User } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiRequest } from '../api/client';
import {
  AnywhereDoorIcon,
  MissPravsAvatar,
  TakeCopterIcon,
} from '../components/DoraemonDecor';
import { useAuth } from '../context/AuthContext';

type AuthMode = 'login' | 'signup' | 'forgot' | 'reset';

export function AuthPage({ initialMode = 'login' }: { initialMode?: AuthMode }) {
  const { login, signup } = useAuth();
  const [searchParams] = useSearchParams();
  const tokenFromUrl = searchParams.get('token') || '';

  const [mode, setMode] = useState<AuthMode>(tokenFromUrl ? 'reset' : initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [resetToken, setResetToken] = useState(tokenFromUrl);
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [devResetUrl, setDevResetUrl] = useState<string | null>(null);

  const formId = useId();

  useEffect(() => {
    if (tokenFromUrl) {
      setMode('reset');
      setResetToken(tokenFromUrl);
    }
  }, [tokenFromUrl]);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setInfoMessage(null);
    setDevResetUrl(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setLoading(true);

    try {
      if (mode === 'login') {
        await login(email, password);
      } else if (mode === 'signup') {
        await signup(email, password, displayName);
      } else if (mode === 'forgot') {
        const res = await apiRequest<{
          message: string;
          devResetToken?: string;
          devResetUrl?: string;
        }>('/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email }),
        });
        setInfoMessage(res.message);
        if (res.devResetToken) setResetToken(res.devResetToken);
        if (res.devResetUrl) setDevResetUrl(res.devResetUrl);
      } else if (mode === 'reset') {
        const res = await apiRequest<{ message: string }>('/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({ token: resetToken, newPassword }),
        });
        setInfoMessage(res.message);
        setMode('login');
        setPassword('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh doraemon-sky-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white/95 backdrop-blur-md rounded-3xl shadow-2xl shadow-sky-200/60 border-2 border-sky-100 p-7 sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="flex items-center gap-3">
            <MissPravsAvatar character="doraemon" className="w-20 h-20 animate-float-soft" />
            <MissPravsAvatar character="dorami" className="w-16 h-16 -ml-5 mt-3" />
          </div>

          <h1 className="mt-4 font-display text-3xl font-bold bg-gradient-to-r from-[#1D74C7] via-[#3898EC] to-[#F472B6] bg-clip-text text-transparent">
            MissPravs
          </h1>
          <p className="text-xs font-extrabold text-pink-500 tracking-wide">
            Me ❤️ Doraemon
          </p>

          <div className="mt-3 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-50 border border-sky-100 text-[11px] font-bold text-sky-700">
            <TakeCopterIcon className="w-3.5 h-3.5" />
            <span>
              {mode === 'login' && 'Open your Anywhere Door to your timetable'}
              {mode === 'signup' && 'Create your cozy student planner'}
              {mode === 'forgot' && 'Time Machine password recovery'}
              {mode === 'reset' && 'Set a fresh new password'}
            </span>
            <AnywhereDoorIcon className="w-3.5 h-3.5" />
          </div>
        </div>

        {(mode === 'login' || mode === 'signup') && (
          <div className="mt-5 grid grid-cols-2 gap-1.5 bg-sky-50/80 p-1 rounded-2xl border border-sky-100">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`py-2 rounded-xl text-xs font-extrabold transition-all ${
                mode === 'login'
                  ? 'bg-white text-[#2478CC] shadow-xs'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`py-2 rounded-xl text-xs font-extrabold transition-all ${
                mode === 'signup'
                  ? 'bg-white text-[#2478CC] shadow-xs'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Create Account
            </button>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-semibold text-rose-700"
            >
              {error}
            </div>
          )}

          {infoMessage && (
            <div
              role="status"
              className="rounded-2xl bg-sky-50 border border-sky-200 px-4 py-3 text-xs font-semibold text-sky-800 space-y-2"
            >
              <p>{infoMessage}</p>
              {devResetUrl && (
                <button
                  type="button"
                  onClick={() => setMode('reset')}
                  className="inline-flex items-center gap-1 font-extrabold text-[#2478CC] underline"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Continue to Reset Password
                </button>
              )}
            </div>
          )}

          {mode === 'signup' && (
            <div>
              <label htmlFor={`${formId}-name`} className="block text-xs font-bold text-slate-700 mb-1">
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id={`${formId}-name`}
                  name="displayName"
                  type="text"
                  required
                  autoComplete="name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g., MissPravs"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white text-sm"
                />
              </div>
            </div>
          )}

          {mode !== 'reset' && (
            <div>
              <label htmlFor={`${formId}-email`} className="block text-xs font-bold text-slate-700 mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id={`${formId}-email`}
                  name="email"
                  type="email"
                  required
                  autoComplete="username"
                  spellCheck={false}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@university.edu"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white text-sm"
                />
              </div>
            </div>
          )}

          {(mode === 'login' || mode === 'signup') && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor={`${formId}-pwd`} className="block text-xs font-bold text-slate-700">
                  Password
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-xs font-bold text-sky-600 hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id={`${formId}-pwd`}
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'signup' ? 8 : 1}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  aria-describedby={mode === 'signup' ? `${formId}-pwd-hint` : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? 'At least 8 characters' : 'Enter your password'}
                  className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-pressed={showPassword}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {mode === 'signup' && (
                <p id={`${formId}-pwd-hint`} className="mt-1 text-[11px] text-slate-500">
                  Minimum 8 characters. Secured with bcrypt hashing in MySQL.
                </p>
              )}
            </div>
          )}

          {mode === 'reset' && (
            <>
              <div>
                <label htmlFor={`${formId}-token`} className="block text-xs font-bold text-slate-700 mb-1">
                  Reset Token
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id={`${formId}-token`}
                    name="token"
                    type="text"
                    required
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    placeholder="Paste your reset token"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white text-sm font-mono"
                  />
                </div>
              </div>
              <div>
                <label htmlFor={`${formId}-newpwd`} className="block text-xs font-bold text-slate-700 mb-1">
                  New Password
                </label>
                <input
                  id={`${formId}-newpwd`}
                  name="newPassword"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white text-sm"
                />
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-[#3B9AE1] to-[#56B4F9] hover:from-[#2B86D6] hover:to-[#3B9AE1] text-white font-extrabold text-sm shadow-md shadow-sky-200 disabled:opacity-60 transition-all"
          >
            {loading
              ? 'Please wait...'
              : mode === 'login'
              ? 'Sign In'
              : mode === 'signup'
              ? 'Create Account'
              : mode === 'forgot'
              ? 'Prepare Reset Link'
              : 'Update Password'}
          </button>

          {(mode === 'forgot' || mode === 'reset') && (
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="w-full py-2 text-xs font-bold text-slate-500 hover:text-slate-700"
            >
              Back to Sign In
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
