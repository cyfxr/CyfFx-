import React from 'react';
import { AlertCircle, CheckCircle2, Lock, Mail, User as UserIcon } from 'lucide-react';
import {
  changeUserPassword,
  resetUserPassword,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
  authFetch,
} from '../lib/firebase.ts';
import type { AppRoute, UserProfile } from '../lib/types.ts';
import { formatRelativeDate } from '../lib/validation.ts';

function readableAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('auth/operation-not-allowed')) {
    return 'Email/password sign-in is not yet enabled for this project. Use Google Sign-In above, or enable Email/Password inside your Firebase Authentication console.';
  }
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password')) {
    return 'Incorrect email address or password.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'An account with that email already exists. Try signing in instead.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Please choose a password of at least 6 characters.';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Sign-in window was closed before completing.';
  }
  return raw.replace(/^Firebase:\s*/i, '').replace(/\s*\(auth\/[^)]+\)\.?/i, '');
}

interface AuthPageProps {
  initialMode?: 'login' | 'register' | 'reset';
  onSuccess: () => void;
  onNavigate: (route: AppRoute) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({
  initialMode = 'login',
  onSuccess,
  onNavigate,
}) => {
  const [mode, setMode] = React.useState<'login' | 'register' | 'reset'>(initialMode);
  const [fullName, setFullName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [message, setMessage] = React.useState('');

  React.useEffect(() => {
    setMode(initialMode);
    setError('');
    setMessage('');
  }, [initialMode]);

  const handleGoogle = async () => {
    setError('');
    setMessage('');
    setLoading(true);
    try {
      await signInWithGoogle();
      onSuccess();
    } catch (err) {
      setError(readableAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      if (mode === 'reset') {
        await resetUserPassword(email);
        setMessage('If an account exists for that email, a password reset link has been sent.');
      } else if (mode === 'register') {
        await signUpWithEmail(email, password, fullName);
        onSuccess();
      } else {
        await signInWithEmail(email, password);
        onSuccess();
      }
    } catch (err) {
      setError(readableAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-6 py-16 cyf-grid-bg">
      <div className="w-full max-w-[440px] bg-[#111317] border border-white/[0.09] rounded-lg p-7 sm:p-8 space-y-6">
        <div className="space-y-1.5 text-center">
          <p className="font-display text-sm font-bold tracking-[0.16em] text-[#C8A96A]">CYF FX</p>
          <h1 className="text-2xl font-bold tracking-tight text-[#F3F4F6]">
            {mode === 'register'
              ? 'Create Student Account'
              : mode === 'reset'
                ? 'Reset Password'
                : 'Sign In to the Academy'}
          </h1>
          <p className="text-xs text-[#8B92A0]">
            {mode === 'register'
              ? 'Access structured forex trading modules and track your progress.'
              : mode === 'reset'
                ? 'Enter your email to receive a password reset link.'
                : 'Continue your masterclass progress or manage academy content.'}
          </p>
        </div>

        {/* Google Sign-In */}
        {mode !== 'reset' && (
          <>
            <button
              type="button"
              disabled={loading}
              onClick={handleGoogle}
              className="w-full py-2.5 px-4 flex items-center justify-center gap-3 text-sm font-semibold text-[#0B0C0E] bg-[#F3F4F6] hover:bg-white rounded-md transition-colors disabled:opacity-60 cursor-pointer"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-white/[0.08]" />
              <span className="shrink-0 mx-3 text-[11px] text-[#6E7582]">or use email</span>
              <div className="flex-grow border-t border-white/[0.08]" />
            </div>
          </>
        )}

        {error && (
          <div className="flex items-start gap-2.5 p-3 text-xs leading-relaxed text-[#FCA5A5] bg-[#3B181C]/60 border border-[#F87171]/30 rounded-md">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {message && (
          <div className="flex items-start gap-2.5 p-3 text-xs leading-relaxed text-[#6EE7B7] bg-[#0F2C22]/70 border border-[#34D399]/30 rounded-md">
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{message}</span>
          </div>
        )}

        <form onSubmit={handleEmailSubmit} className="space-y-4">
          {mode === 'register' && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#A1A7B3]" htmlFor="auth-fullname">
                Full Name
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-[#6E7582] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-fullname"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6] focus:outline-none focus:border-[#C8A96A]"
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#A1A7B3]" htmlFor="auth-email">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#6E7582] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6] focus:outline-none focus:border-[#C8A96A]"
              />
            </div>
          </div>

          {mode !== 'reset' && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-[#A1A7B3]" htmlFor="auth-password">
                  Password
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => setMode('reset')}
                    className="text-xs text-[#C8A96A] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#6E7582] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6] focus:outline-none focus:border-[#C8A96A]"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 text-sm font-semibold text-[#0B0C0E] bg-[#C8A96A] hover:bg-[#D9BC7E] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
          >
            {loading
              ? 'Please wait...'
              : mode === 'register'
                ? 'Create Account'
                : mode === 'reset'
                  ? 'Send Reset Link'
                  : 'Sign In'}
          </button>
        </form>

        <div className="pt-2 text-center text-xs text-[#8B92A0] space-y-2">
          {mode === 'login' ? (
            <p>
              New to CYF FX?{' '}
              <button
                type="button"
                onClick={() => setMode('register')}
                className="text-[#C8A96A] font-medium hover:underline cursor-pointer"
              >
                Create an account
              </button>
            </p>
          ) : (
            <p>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => setMode('login')}
                className="text-[#C8A96A] font-medium hover:underline cursor-pointer"
              >
                Sign in
              </button>
            </p>
          )}
          <p className="text-[11px] text-[#6E7582]">
            By continuing, you acknowledge our{' '}
            <button
              type="button"
              onClick={() => onNavigate({ page: 'disclaimer' })}
              className="underline hover:text-[#A1A7B3] cursor-pointer"
            >
              Trading Risk Disclaimer
            </button>
            .
          </p>
        </div>
      </div>
    </main>
  );
};

interface ProfilePageProps {
  user: UserProfile;
  onUserUpdated: (user: UserProfile) => void;
  onSignOut: () => void;
  onNavigate: (route: AppRoute) => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  user,
  onUserUpdated,
  onSignOut,
  onNavigate,
}) => {
  const [fullName, setFullName] = React.useState(user.fullName);
  const [bio, setBio] = React.useState(user.bio);
  const [saving, setSaving] = React.useState(false);
  const [profileNotice, setProfileNotice] = React.useState('');
  const [profileError, setProfileError] = React.useState('');

  const [currentPassword, setCurrentPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [pwSaving, setPwSaving] = React.useState(false);
  const [pwNotice, setPwNotice] = React.useState('');
  const [pwError, setPwError] = React.useState('');

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileNotice('');
    setProfileError('');
    setSaving(true);
    try {
      const res = await authFetch('/api/me', {
        method: 'PATCH',
        body: JSON.stringify({ fullName, bio }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update profile.');
      onUserUpdated(data.user);
      setProfileNotice('Profile saved successfully.');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwNotice('');
    setPwError('');
    setPwSaving(true);
    try {
      await changeUserPassword(currentPassword, newPassword);
      setPwNotice('Your password has been updated.');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setPwError(
        'If you signed in with Google, manage your password inside your Google Account settings. ' +
          readableAuthError(err),
      );
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <main className="max-w-[820px] mx-auto px-6 py-14 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-white/[0.08]">
        <div>
          <p className="text-xs font-medium text-[#C8A96A]">Account &amp; Security</p>
          <h1 className="text-3xl font-bold tracking-tight text-[#F3F4F6] mt-1">
            {user.fullName || user.email}
          </h1>
          <p className="text-xs text-[#8B92A0] mt-1">
            {user.email} · {user.role === 'admin' ? 'Administrator' : 'Student'} · Joined{' '}
            {formatRelativeDate(user.createdAt)}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate({ page: 'dashboard' })}
            className="px-4 py-2 text-xs font-medium text-[#F3F4F6] border border-white/[0.12] rounded-md hover:border-white/[0.28] cursor-pointer"
          >
            Back to Dashboard
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="px-4 py-2 text-xs font-medium text-[#FCA5A5] border border-[#F87171]/30 rounded-md hover:bg-[#3B181C]/40 cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>

      {/* Edit Profile */}
      <section className="bg-[#111317] border border-white/[0.08] rounded-lg p-6 sm:p-7 space-y-5">
        <h2 className="text-lg font-semibold text-[#F3F4F6]">Profile Details</h2>
        {profileError && (
          <p className="text-xs text-[#FCA5A5] bg-[#3B181C]/60 border border-[#F87171]/30 p-3 rounded-md">
            {profileError}
          </p>
        )}
        {profileNotice && (
          <p className="text-xs text-[#6EE7B7] bg-[#0F2C22]/70 border border-[#34D399]/30 p-3 rounded-md">
            {profileNotice}
          </p>
        )}
        <form onSubmit={handleProfileSave} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#A1A7B3]" htmlFor="profile-name">
              Display Name
            </label>
            <input
              id="profile-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6] focus:outline-none focus:border-[#C8A96A]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#A1A7B3]" htmlFor="profile-bio">
              Trading Focus / Notes
            </label>
            <textarea
              id="profile-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="e.g. Focusing on London session EUR/USD structure and risk execution"
              className="w-full px-3.5 py-2.5 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6] focus:outline-none focus:border-[#C8A96A]"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 text-xs font-semibold text-[#0B0C0E] bg-[#C8A96A] hover:bg-[#D9BC7E] rounded-md cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      </section>

      {/* Change Password */}
      <section className="bg-[#111317] border border-white/[0.08] rounded-lg p-6 sm:p-7 space-y-5">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-[#F3F4F6]">Change Password</h2>
          <p className="text-xs text-[#8B92A0]">
            Applies to email/password accounts. Google accounts manage security directly through Google.
          </p>
        </div>
        {pwError && (
          <p className="text-xs text-[#FCA5A5] bg-[#3B181C]/60 border border-[#F87171]/30 p-3 rounded-md">
            {pwError}
          </p>
        )}
        {pwNotice && (
          <p className="text-xs text-[#6EE7B7] bg-[#0F2C22]/70 border border-[#34D399]/30 p-3 rounded-md">
            {pwNotice}
          </p>
        )}
        <form onSubmit={handlePasswordChange} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#A1A7B3]" htmlFor="pw-current">
              Current Password
            </label>
            <input
              id="pw-current"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6] focus:outline-none focus:border-[#C8A96A]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#A1A7B3]" htmlFor="pw-new">
              New Password
            </label>
            <input
              id="pw-new"
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#0B0C0E] border border-white/[0.12] rounded-md text-[#F3F4F6] focus:outline-none focus:border-[#C8A96A]"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={pwSaving}
              className="px-5 py-2.5 text-xs font-semibold text-[#F3F4F6] bg-[#1B1F27] hover:bg-[#252B36] border border-white/[0.12] rounded-md cursor-pointer"
            >
              {pwSaving ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </section>
    </main>
  );
};
