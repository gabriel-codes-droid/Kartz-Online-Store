// ResetPassword.tsx - finish a password reset using the token from the
// email link. Verifies the token on mount so we can show a friendly
// "expired / used / invalid" state before the user fills anything in.
import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, ShieldCheck, Check, X, AlertTriangle, Loader2 } from 'lucide-react';
import api from '../api';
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
      ? 'password is required'
      : password.length < 6
        ? 'password must be at least 6 characters'
        : undefined;
    const cErr = password !== confirm ? 'passwords do not match' : undefined;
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
      const msg = ax?.response?.data?.error || 'reset failed. try requesting a new link.';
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
      <div className="kz-auth-shell kz-fade-up">
        <div className="kz-auth-form-wrap">
          <div className="w-full max-w-md flex flex-col items-center gap-4 py-20">
            <Spinner size={28} />
            <p className="text-kartz-mute text-sm">checking your reset link…</p>
          </div>
        </div>
      </div>
    );
  }

  if (state === 'invalid' || state === 'expired' || state === 'used') {
    const reason =
      state === 'expired'
        ? 'this reset link has expired.'
        : state === 'used'
          ? 'this reset link has already been used.'
          : 'this reset link is invalid.';
    return (
      <div className="kz-auth-shell kz-fade-up">
        <aside className="kz-auth-side">
          <div className="kz-auth-emoji" style={{ top: '15%', left: '14%' }}>⏰</div>
          <div className="kz-auth-emoji" style={{ top: '45%', right: '12%' }}>🔐</div>
          <div className="kz-auth-emoji" style={{ bottom: '20%', left: '16%' }}>📭</div>

          <Link to="/" className="relative flex items-center gap-2 z-10">
            <span className="inline-block w-3 h-3 rounded-full bg-kartz-amber shadow-glowSm" />
            <span className="font-display text-xl tracking-wide">
              kartz<span className="text-kartz-amber">.</span>
            </span>
          </Link>

          <div className="relative z-10 max-w-md">
            <span className="kz-pill mb-4">
              <ShieldCheck size={12} /> link problem
            </span>
            <h2 className="font-display text-3xl sm:text-4xl xl:text-5xl leading-tight font-bold mb-4">
              link <span className="text-kartz-amber">{state}</span>.
            </h2>
            <p className="text-kartz-mute text-base sm:text-lg">{reason}</p>
            <p className="text-kartz-mute text-base sm:text-lg mt-3">
              no stress — just request a fresh one and we'll send a new link
              to your email.
            </p>
          </div>
        </aside>

        <div className="kz-auth-form-wrap">
          <div className="w-full max-w-md">
            <div className="kz-error-banner" role="alert">
              <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <strong className="font-semibold">{reason}</strong>{' '}
                request a new one below.
              </div>
            </div>

            <h1 className="kz-section-title text-2xl sm:text-3xl mt-6">get a new link</h1>
            <p className="kz-section-sub mb-6">
              we'll email you a fresh reset link, valid for 1 hour.
            </p>

            <Link to="/forgot-password" className="kz-btn w-full justify-center">
              request new reset link
            </Link>

            <p className="text-xs text-kartz-mute text-center mt-6">
              remembered it?{' '}
              <Link to="/login" className="text-kartz-amber hover:underline">
                back to log in
              </Link>
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="kz-auth-shell kz-fade-up">
        <div className="kz-auth-form-wrap">
          <div className="w-full max-w-md">
            <div className="kz-success-banner" role="status">
              <Check size={18} className="flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <strong className="font-semibold">password updated.</strong>{' '}
                signing you in and taking you home…
              </div>
            </div>
            <h1 className="kz-section-title text-2xl sm:text-3xl mt-6">you're all set</h1>
            <p className="kz-section-sub mb-6">
              your new password is active. if you're not redirected in a
              moment,{' '}
              <Link to="/" className="text-kartz-amber hover:underline">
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
    <div className="kz-auth-shell kz-fade-up">
      <aside className="kz-auth-side">
        <div className="kz-auth-emoji" style={{ top: '10%', left: '12%' }}>🔑</div>
        <div className="kz-auth-emoji" style={{ top: '40%', right: '8%' }}>✨</div>
        <div className="kz-auth-emoji" style={{ bottom: '25%', left: '15%' }}>🛡️</div>
        <div className="kz-auth-emoji" style={{ bottom: '12%', right: '14%' }}>🎉</div>

        <Link to="/" className="relative flex items-center gap-2 z-10">
          <span className="inline-block w-3 h-3 rounded-full bg-kartz-amber shadow-glowSm" />
          <span className="font-display text-xl tracking-wide">
            kartz<span className="text-kartz-amber">.</span>
          </span>
        </Link>

        <div className="relative z-10 max-w-md">
          <span className="kz-pill mb-4">
            <ShieldCheck size={12} /> secure reset
          </span>
          <h2 className="font-display text-3xl sm:text-4xl xl:text-5xl leading-tight font-bold mb-4">
            pick a new <span className="text-kartz-amber">password</span>.
          </h2>
          <p className="text-kartz-mute text-base sm:text-lg">
            make it at least 6 characters. mixing letters, numbers, and a
            symbol or two will keep your account extra safe.
          </p>
          <ul className="kz-feature-list">
            <li>Link can only be used <strong className="text-kartz-amber">once</strong></li>
            <li>We'll sign you in automatically after</li>
            <li>All other pending reset links will be invalidated</li>
          </ul>
        </div>

        <div className="relative z-10 mt-4 text-sm text-kartz-mute">
          changed your mind?{' '}
          <Link to="/login" className="text-kartz-amber hover:underline font-semibold">
            back to log in
          </Link>
        </div>
      </aside>

      <div className="kz-auth-form-wrap">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex justify-center mb-6">
            <Link to="/" className="flex items-center gap-2">
              <span className="inline-block w-3 h-3 rounded-full bg-kartz-amber shadow-glowSm" />
              <span className="font-display text-xl tracking-wide">
                kartz<span className="text-kartz-amber">.</span>
              </span>
            </Link>
          </div>

          <h1 className="kz-section-title text-2xl sm:text-3xl">set a new password</h1>
          <p className="kz-section-sub mb-6">
            this link expires in 1 hour. choose something memorable but secure.
          </p>

          <form onSubmit={submit} className="space-y-4" noValidate>
            {err && (
              <div className="kz-error-banner" role="alert">
                <X size={16} className="mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <strong className="font-semibold">reset failed:</strong> {err}
                </div>
              </div>
            )}

            <div>
              <label className="kz-label" htmlFor="reset-password">new password</label>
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
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-kartz-mute hover:text-kartz-amber transition-colors"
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
                  <span className="text-xs text-kartz-mute min-w-[3rem] text-right capitalize">
                    {strength.label}
                  </span>
                </div>
              )}
              {fieldErrors.password && (
                <p className="kz-field-hint is-bad" role="alert">{fieldErrors.password}</p>
              )}
            </div>

            <div>
              <label className="kz-label" htmlFor="reset-confirm">confirm new password</label>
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
                <p className="kz-field-hint is-ok" role="status">✓ passwords match</p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="kz-btn w-full justify-center mt-2"
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : 'update password'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
