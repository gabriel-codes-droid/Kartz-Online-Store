// ResetPassword.tsx - finish a password reset using the token from the
// email link. Verifies the token on mount so we can show a friendly
// "expired / used / invalid" state before the user fills anything in.
import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, ShieldCheck, Check, X, AlertTriangle, Loader2 } from 'lucide-react';
import api from '../api';
import AuthSide from '../components/AuthSide';
import { setToken } from '../api';
import { useAuth } from '../auth-firebase';
import Spinner from '../components/Spinner';

type TokenState = 'checking' | 'valid' | 'invalid' | 'expired' | 'used';

function passwordStrength(p: string): { score: 0 | 1 | 2 | 3; label: string } {
  if (!p) return { score: 0, label: '—' };
  let score = 0;
  if (p.length >= 6) score++;
  if (p.length >= 10) score++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p) && /\d/.test(p)) score++;
  const map = ['weak', 'okay', 'good', 'strong'] as const;
  return { score: score as 0 | 1 | 2 | 3, label: map[score] };
}

export default function ResetPassword(): React.ReactElement {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const nav = useNavigate();
  const { login } = useAuth();

  const [state, setState] = useState<TokenState>('checking');
  const [password, setPassword] = useState<string>('');
  const [confirm, setConfirm] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [err, setErr] = useState<string>('');
  const [fieldErrors, setFieldErrors] = useState<{ password?: string; confirm?: string }>({});
  const [loading, setLoading] = useState<boolean>(false);
  const [done, setDone] = useState<boolean>(false);

  // Verify token on mount
  useEffect(() => {
    if (!token) {
      setState('invalid');
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const { data } = await api.get<{ valid: boolean; reason?: string }>(
          `/auth/reset-password/${encodeURIComponent(token)}`
        );
        if (cancelled) return;
        if (data.valid) {
          setState('valid');
        } else if (data.reason === 'expired') {
          setState('expired');
        } else if (data.reason === 'used') {
          setState('used');
        } else {
          setState('invalid');
        }
      } catch {
        if (!cancelled) setState('invalid');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const strength = passwordStrength(password);

  async function submit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setErr('');
    const pErr = !password
      ? 'Password is required'
      : password.length < 6
        ? 'Password must be at least 6 characters'
        : undefined;
    const cErr = password !== confirm ? 'Passwords do not match' : undefined;
    if (pErr || cErr) {
      setFieldErrors({ password: pErr, confirm: cErr });
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post<{
        ok: boolean;
        token: string;
        user: import('../types').User;
      }>('/auth/reset-password', { token, password });
      setToken(data.token);
      setDone(true);
      // auto-redirect to home after a short pause so the success state is visible
      setTimeout(async () => {
        try {
          await login(data.user.email, password);
        } catch {
          // ignore — token is already set, page refresh will pick it up
        }
        nav('/', { replace: true });
      }, 1200);
    } catch (e2) {
      const ax = e2 as { response?: { data?: { error?: string } } };
      const msg = ax?.response?.data?.error || 'Reset failed. Try requesting a new link.';
      setErr(msg);
      // if the server says the link is bad, flip the state too
      const lower = msg.toLowerCase();
      if (lower.includes('expired')) setState('expired');
      else if (lower.includes('used')) setState('used');
      else if (lower.includes('invalid')) setState('invalid');
    } finally {
      setLoading(false);
    }
  }

  // --- render branches ---
  if (state === 'checking') {
    return (
      <div className="kz-auth-shell">
        <div className="kz-auth-form-wrap">
          <div className="w-full max-w-md flex flex-col items-center gap-4 py-20">
            <Spinner size={28} />
            <p className="text-mute text-sm">Checking your reset link…</p>
          </div>
        </div>
      </div>
    );
  }

  if (state === 'invalid' || state === 'expired' || state === 'used') {
    const reason =
      state === 'expired'
        ? 'This reset link has expired.'
        : state === 'used'
          ? 'This reset link has already been used.'
          : 'This reset link is invalid.';
    return (
      <div className="kz-auth-shell">
        <AuthSide title="This link does not work." text="Ask for a new one and we will email it to you." />

        <div className="kz-auth-form-wrap">
          <div className="w-full max-w-md">
            <div className="kz-error-banner" role="alert">
              <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <strong className="font-semibold">{reason}</strong>{' '}
                Request a new one below.
              </div>
            </div>

      <h1 className="kz-title mt-6">Get a new link</h1>
            <p className="kz-sub mb-6">
              We'll email you a fresh reset link, valid for 1 hour.
            </p>

            <Link to="/forgot-password" className="kz-btn w-full justify-center">
              Request new reset link
            </Link>

            <p className="text-xs text-mute text-center mt-6">
              Remembered it?{' '}
              <Link to="/login" className="kz-link">
                Back to log in
              </Link>
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="kz-auth-shell">
        <div className="kz-auth-form-wrap">
          <div className="w-full max-w-md">
            <div className="kz-success-banner" role="status">
              <Check size={18} className="flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <strong className="font-semibold">Password updated.</strong>{' '}
                Signing you in and taking you home…
              </div>
            </div>
      <h1 className="kz-title mt-6">You're all set</h1>
            <p className="kz-sub mb-6">
              Your new password is active. If you're not redirected in a
              moment,{' '}
              <Link to="/" className="kz-link">
                click here
              </Link>
              .
            </p>
          </div>
        </div>
      </div>
    );
  }

  // state === 'valid' — show the form
  return (
    <div className="kz-auth-shell">
      <AuthSide
        title="Choose a new password."
        text="Use at least 6 characters. Mixing letters, numbers and symbols makes it stronger."
        points={[
          'We will log you in straight after',
        ]}
      />

      <div className="kz-auth-form-wrap">
        <div className="w-full max-w-md">
          <h1 className="kz-title">Set a new password</h1>
          <p className="kz-sub mb-6">
            This link expires in 1 hour. Choose something memorable but secure.
          </p>

          <form onSubmit={submit} className="space-y-4" noValidate>
            {err && (
              <div className="kz-error-banner" role="alert">
                <X size={16} className="mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <strong className="font-semibold">Reset failed:</strong> {err}
                </div>
              </div>
            )}

            <div>
              <label className="kz-label" htmlFor="reset-password">New password</label>
              <div className="relative">
                <input
                  id="reset-password"
                  className={`kz-input pr-10 ${fieldErrors.password ? 'is-bad' : ''}`}
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setFieldErrors((p) => ({ ...p, password: undefined }));
                  }}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  autoFocus
                  required
                  minLength={6}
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
              {password && (
                <div className="mt-2 flex items-center gap-2">
                  <div className="kz-strength-track flex-1">
                    {[0, 1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className={`kz-strength-seg ${i < strength.score ? `on-${strength.score}` : ''}`}
                      />
                    ))}
                  </div>
                  <span className="text-xs text-mute min-w-[3rem] text-right capitalize">
                    {strength.label}
                  </span>
                </div>
              )}
              {fieldErrors.password && (
                <p className="kz-field-hint is-bad" role="alert">{fieldErrors.password}</p>
              )}
            </div>

            <div>
              <label className="kz-label" htmlFor="reset-confirm">Confirm new password</label>
              <input
                id="reset-confirm"
                className={`kz-input ${fieldErrors.confirm ? 'is-bad' : ''}`}
                type={showPassword ? 'text' : 'password'}
                value={confirm}
                onChange={(e) => {
                  setConfirm(e.target.value);
                  setFieldErrors((p) => ({ ...p, confirm: undefined }));
                }}
                placeholder="••••••••"
                autoComplete="new-password"
                required
                minLength={6}
              />
              {fieldErrors.confirm && (
                <p className="kz-field-hint is-bad" role="alert">{fieldErrors.confirm}</p>
              )}
              {confirm && password === confirm && (
                <p className="kz-field-hint is-ok" role="status">Passwords match</p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="kz-btn w-full justify-center mt-2"
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : 'Update password'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
