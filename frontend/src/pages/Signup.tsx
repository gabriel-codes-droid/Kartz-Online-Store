// Signup.tsx - split-screen signup with live username availability,
// password strength meter, and friendly error surfacing.
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, X, Eye, EyeOff, Sparkles, ShieldCheck, Wallet, Globe2 } from 'lucide-react';
import { useAuth } from '../auth-firebase';
import { track } from '../analytics';
import AuthLink from '../components/AuthLink';
import AuthSide from '../components/AuthSide';
import { isUsernameTaken } from '../firebase-services';
import { playWelcome } from '../components/Welcome';
import Working from '../components/Working';

const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,30}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidUsername(value: string): boolean {
  const trimmed = value.trim();
  if (!USERNAME_RE.test(trimmed)) return false;
  // extra check: reject if it looks like an email
  if (EMAIL_RE.test(trimmed)) return false;
  // Firestore reserves ids that look like __this__
  if (/^__.*__$/.test(trimmed)) return false;
  return true;
}

type FieldStatus = 'idle' | 'checking' | 'available' | 'taken' | 'invalid';

function passwordStrength(p: string): { score: 0 | 1 | 2 | 3; label: string } {
  if (!p) return { score: 0, label: '—' };
  let score = 0;
  if (p.length >= 6) score++;
  if (p.length >= 10) score++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p) && /\d/.test(p)) score++;
  const map = ['weak', 'okay', 'good', 'strong'] as const;
  return { score: score as 0 | 1 | 2 | 3, label: map[score] };
}

function statusToHintClass(s: FieldStatus): string {
  if (s === 'available') return 'kz-field-hint is-ok';
  if (s === 'taken' || s === 'invalid') return 'kz-field-hint is-bad';
  return 'kz-field-hint is-mute';
}

export default function Signup(): React.ReactElement {
  const { signup } = useAuth();
  const nav = useNavigate();
  const [username, setUsername] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);

  const [usernameStatus, setUsernameStatus] = useState<FieldStatus>('idle');
  const [emailStatus, setEmailStatus] = useState<FieldStatus>('idle');

  const [err, setErr] = useState<string>('');
  const [fieldErrors, setFieldErrors] = useState<{ username?: string; email?: string; password?: string }>({});
  const [loading, setLoading] = useState<boolean>(false);

  // Live username availability
  useEffect(() => {
    const trimmed = username.trim();
    if (!trimmed) { setUsernameStatus('idle'); return; }
    if (!isValidUsername(trimmed)) { setUsernameStatus('invalid'); return; }
    setUsernameStatus('checking');
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const taken = await isUsernameTaken(trimmed);
        if (!cancelled) setUsernameStatus(taken ? 'taken' : 'available');
      } catch {
        if (!cancelled) setUsernameStatus('idle');
      }
    }, 500);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [username]);

  // Only the format is checked here. Firebase reports a used email on submit.
  useEffect(() => {
    const trimmed = email.trim();
    setEmailStatus(trimmed && !EMAIL_RE.test(trimmed) ? 'invalid' : 'idle');
  }, [email]);

  const strength = passwordStrength(password);

  async function submit(e: React.FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    const button = e.currentTarget.querySelector('[type=submit]');
    setErr('');
    setFieldErrors({});

    // local validation - FIX: reject emails as usernames
    const uErr = !username.trim()
      ? 'Username is required'
      : !isValidUsername(username.trim())
        ? 'Username must be 3-30 chars (letters, numbers, _ . -) and cannot be an email'
        : undefined;
    const eErr = !email.trim()
      ? 'Email is required'
      : !EMAIL_RE.test(email.trim())
        ? 'Please enter a valid email'
        : undefined;
    const pErr = !password
      ? 'Password is required'
      : password.length < 6
        ? 'Password must be at least 6 characters'
        : undefined;
    if (uErr || eErr || pErr) {
      setFieldErrors({ username: uErr, email: eErr, password: pErr });
      return;
    }

    setLoading(true);
    try {
      const user = await signup({
        username: username.trim(),
        email: email.trim(),
        password,
      });
      track('sign_up', { method: 'password' });
      await playWelcome(user.displayName || user.username, { isNew: true, from: button });
      nav('/', { replace: true });
    } catch (e2) {
      const { code = '', message = '' } = e2 as { code?: string; message?: string };
      if (code === 'auth/email-already-in-use') {
        setErr('That email is already in use. Try logging in, or use a different email.');
        setFieldErrors({ email: 'Email already in use' });
        setEmailStatus('taken');
      } else if (message === 'Username already exists') {
        setErr('That username is taken. Pick another.');
        setFieldErrors({ username: 'Username already taken' });
        setUsernameStatus('taken');
      } else {
        setErr('Please check your details and try again.');
      }
    } finally {
      setLoading(false);
    }
  }

  const usernameInputCls = `kz-input ${fieldErrors.username || usernameStatus === 'taken' || usernameStatus === 'invalid' ? 'is-bad' : ''}`;
  const emailInputCls = `kz-input ${fieldErrors.email || emailStatus === 'taken' || emailStatus === 'invalid' ? 'is-bad' : ''}`;
  const passwordInputCls = `kz-input pr-10 ${fieldErrors.password ? 'is-bad' : ''}`;

  return (
    <div className="kz-auth-shell">
      <AuthSide
        busy={loading}
        title="Start your collection."
        text="Buy original work from artists in Rwanda, priced in RWF."
        points={[
          'Artists keep 95% of every sale',
          'Open an artist account whenever you are ready',
        ]}
      />

      {/* Form side */}
      <div className="kz-auth-form-wrap">
        <div className="w-full max-w-md">
          <h1 className="kz-title">Create your account</h1>
          <p className="kz-sub mb-6">
            Already a member?{' '}
            <AuthLink to="/login" className="kz-link">
              Log in
            </AuthLink>
          </p>

          <form onSubmit={submit} className="space-y-4" noValidate>
            {err && (
              <div className="kz-error-banner" role="alert">
                <X size={16} className="mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <strong className="font-semibold">Sign up failed:</strong> {err}
                </div>
              </div>
            )}

            <div>
              <label className="kz-label" htmlFor="signup-username">Username</label>
              <div className="relative">
                <input
                  id="signup-username"
                  className={usernameInputCls}
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setFieldErrors((p) => ({ ...p, username: undefined }));
                  }}
                  placeholder="e.g. gabriel_m"
                  autoComplete="username"
                  required
                  minLength={3}
                  maxLength={30}
                />
                {usernameStatus === 'available' && (
                  <Check size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-accent pointer-events-none" />
                )}
                {(usernameStatus === 'taken' || usernameStatus === 'invalid') && (
                  <X size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-bad pointer-events-none" />
                )}
              </div>
              {fieldErrors.username ? (
                <p className="kz-field-hint is-bad" role="alert">{fieldErrors.username}</p>
              ) : usernameStatus === 'checking' ? (
                <p className={statusToHintClass(usernameStatus)}>Checking availability…</p>
              ) : usernameStatus === 'available' ? (
                <p className={statusToHintClass(usernameStatus)}>{`username available`}</p>
              ) : usernameStatus === 'taken' ? (
                <p className={statusToHintClass(usernameStatus)}>
                  Already taken. Pick another one.
                </p>
              ) : usernameStatus === 'invalid' ? (
                <p className={statusToHintClass(usernameStatus)}>
                  3-30 chars: letters, numbers, _ . - (emails not allowed)
                </p>
              ) : null}
            </div>

            <div>
              <label className="kz-label" htmlFor="signup-email">Email</label>
              <div className="relative">
                <input
                  id="signup-email"
                  className={emailInputCls}
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setFieldErrors((p) => ({ ...p, email: undefined }));
                  }}
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                />
                {emailStatus === 'available' && (
                  <Check size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-accent pointer-events-none" />
                )}
                {(emailStatus === 'taken' || emailStatus === 'invalid') && (
                  <X size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-bad pointer-events-none" />
                )}
              </div>
              {fieldErrors.email ? (
                <p className="kz-field-hint is-bad" role="alert">{fieldErrors.email}</p>
              ) : emailStatus === 'checking' ? (
                <p className={statusToHintClass(emailStatus)}>Checking availability…</p>
              ) : emailStatus === 'available' ? (
                <p className={statusToHintClass(emailStatus)}>Email available</p>
              ) : emailStatus === 'taken' ? (
                <p className={statusToHintClass(emailStatus)}>
                  Already registered.{' '}
                  <AuthLink to="/login" className="underline">
                    Log in?
                  </AuthLink>
                </p>
              ) : emailStatus === 'invalid' ? (
                <p className={statusToHintClass(emailStatus)}>Enter a valid email address</p>
              ) : null}
            </div>

            <div>
              <label className="kz-label" htmlFor="signup-password">Password (min 6 chars)</label>
              <div className="relative">
                <input
                  id="signup-password"
                  className={passwordInputCls}
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setFieldErrors((p) => ({ ...p, password: undefined }));
                  }}
                  placeholder="••••••••"
                  autoComplete="new-password"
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

            <button
              type="submit"
              disabled={loading}
              className="kz-btn w-full justify-center mt-2"
            >
              {loading ? <Working label="Creating your account" /> : 'Create account'}
            </button>

            <p className="text-xs text-mute text-center">
              By creating an account, you agree to Kartz's terms of service
              and privacy policy.
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}