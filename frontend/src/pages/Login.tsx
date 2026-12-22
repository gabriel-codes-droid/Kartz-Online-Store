// Login.tsx - split-screen login with friendly error surfacing.
import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, X, Sparkles, ShieldCheck, Wallet, Globe2 } from 'lucide-react';
import { useAuth } from '../auth-firebase';
import { track } from '../analytics';
import AuthLink from '../components/AuthLink';
import AuthSide from '../components/AuthSide';
import { playWelcome } from '../components/Welcome';
import Working from '../components/Working';

export default function Login(): React.ReactElement {
  const { login } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [identifier, setIdentifier] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [err, setErr] = useState<string>('');
  const [fieldErrors, setFieldErrors] = useState<{ identifier?: string; password?: string }>({});
  const [loading, setLoading] = useState<boolean>(false);

  async function submit(e: React.FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    const button = e.currentTarget.querySelector('[type=submit]');
    setErr('');
    setFieldErrors({});

    const iErr = !identifier.trim() ? 'Email is required' : undefined;
    const pErr = !password
      ? 'Password is required'
      : password.length < 6
        ? 'Password must be at least 6 characters'
        : undefined;
    if (iErr || pErr) {
      setFieldErrors({ identifier: iErr, password: pErr });
      return;
    }

    setLoading(true);
    try {
      const user = await login(identifier.trim(), password);
      track('login', { method: 'password' });
      await playWelcome(user.displayName || user.username, { from: button });
      const next = params.get('next') || '/';
      nav(next, { replace: true });
    } catch (e2) {
      const { code = '' } = e2 as { code?: string };
      if (/invalid-credential|wrong-password|user-not-found|invalid-email|invalid-login/.test(code)) {
        setErr('Email or password is wrong. Check both and try again.');
      } else if (code === 'auth/too-many-requests') {
        setErr('Too many tries. Wait a few minutes or reset your password.');
      } else {
        setErr('Please check your connection and try again.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="kz-auth-shell">
      <AuthSide
        busy={loading}
        title="Welcome back."
        text="Log in to buy art, follow your orders, or manage the work you sell."
        points={[
          'See your orders and payments',
          'Upload and price your artworks',
        ]}
      />

      {/* Form side */}
      <div className="kz-auth-form-wrap">
        <div className="w-full max-w-md">
          <h1 className="kz-title">Welcome back</h1>
          <p className="kz-sub mb-6">
            New here?{' '}
            <AuthLink to="/signup" className="kz-link">
              Create an account
            </AuthLink>
          </p>

          <form onSubmit={submit} className="space-y-4" noValidate>
            {err && (
              <div className="kz-error-banner" role="alert">
                <X size={16} className="mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <strong className="font-semibold">Log in failed:</strong> {err}
                </div>
              </div>
            )}

            <div>
              <label className="kz-label" htmlFor="login-identifier">Email</label>
              <input
                id="login-identifier"
                type="email"
                className={`kz-input ${fieldErrors.identifier ? 'is-bad' : ''}`}
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  setFieldErrors((p) => ({ ...p, identifier: undefined }));
                }}
                placeholder="you@example.com"
                autoComplete="email"
                autoFocus
                required
              />
              {fieldErrors.identifier && (
                <p className="kz-field-hint is-bad" role="alert">{fieldErrors.identifier}</p>
              )}
            </div>

            <div>
              <label className="kz-label" htmlFor="login-password">Password</label>
              <div className="relative">
                <input
                  id="login-password"
                  className={`kz-input pr-10 ${fieldErrors.password ? 'is-bad' : ''}`}
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setFieldErrors((p) => ({ ...p, password: undefined }));
                  }}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-mute hover:text-accent transition-colors"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="kz-field-hint is-bad" role="alert">{fieldErrors.password}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="kz-btn w-full justify-center mt-2"
            >
              {loading ? <Working label="Logging in" /> : 'Log in'}
            </button>

            <p className="text-xs text-mute text-center">
              Forgot your password?{' '}
              <Link to="/forgot-password" className="kz-link">
                Reset it
              </Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
