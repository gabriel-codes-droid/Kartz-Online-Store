// ForgotPassword.tsx - request a password reset email.
// Always shows a success state regardless of whether the email is on
// file (the backend is designed to not leak which addresses exist),
// but the messaging stays honest about what happens next.
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowLeft, ShieldCheck, Check, Loader2 } from 'lucide-react';
import api from '../api';

export default function ForgotPassword(): React.ReactElement {
  const [email, setEmail] = useState<string>('');
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [err, setErr] = useState<string>('');

  async function submit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setErr('');
    if (!email.trim()) {
      setErr('email is required');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErr('please enter a valid email');
      return;
    }
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email: email.trim() });
      setSubmitted(true);
    } catch (e2) {
      const ax = e2 as { response?: { data?: { error?: string } } };
      setErr(ax?.response?.data?.error || 'something went wrong. try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="kz-auth-shell kz-fade-up">
      <aside className="kz-auth-side">
        <div className="kz-auth-emoji" style={{ top: '10%', left: '12%' }}>🔑</div>
        <div className="kz-auth-emoji" style={{ top: '40%', right: '8%' }}>📬</div>
        <div className="kz-auth-emoji" style={{ bottom: '25%', left: '15%' }}>🛡️</div>
        <div className="kz-auth-emoji" style={{ bottom: '12%', right: '14%' }}>🔒</div>

        <Link to="/" className="relative flex items-center gap-2 z-10">
          <span className="inline-block w-3 h-3 rounded-full bg-kartz-amber shadow-glowSm" />
          <span className="font-display text-xl tracking-wide">
            kartz<span className="text-kartz-amber">.</span>
          </span>
        </Link>

        <div className="relative z-10 max-w-md">
          <span className="kz-pill mb-4">
            <ShieldCheck size={12} /> password recovery
          </span>
          <h2 className="font-display text-3xl sm:text-4xl xl:text-5xl leading-tight font-bold mb-4">
            forgot your <span className="text-kartz-amber">password</span>?
          </h2>
          <p className="text-kartz-mute text-base sm:text-lg">
            no worries — it happens. type the email you signed up with and
            we'll send you a secure link to pick a new one.
          </p>
          <ul className="kz-feature-list">
            <li>Link expires in <strong className="text-kartz-amber">1 hour</strong> for safety</li>
            <li>Only works once — can't be reused by anyone else</li>
            <li>Didn't request it? Just ignore the email</li>
          </ul>
        </div>

        <div className="relative z-10 mt-4 text-sm text-kartz-mute">
          remembered it?{' '}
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

          {submitted ? (
            <div className="kz-fade-up">
              <div className="kz-success-banner" role="status">
                <Check size={18} className="flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <strong className="font-semibold">check your email.</strong>{' '}
                  if <span className="font-mono">{email}</span> is on file,
                  we just sent a reset link. it expires in 1 hour.
                </div>
              </div>
              <h1 className="kz-section-title text-2xl sm:text-3xl mt-6">email sent</h1>
              <p className="kz-section-sub mb-6">
                didn't get it? check your spam folder, or
                <button
                  type="button"
                  className="text-kartz-amber hover:underline font-semibold ml-1"
                  onClick={() => {
                    setSubmitted(false);
                    setEmail('');
                  }}
                >
                  try a different email
                </button>
                .
              </p>
              <Link to="/login" className="kz-btn-ghost w-full justify-center">
                <ArrowLeft size={14} className="mr-2" /> back to log in
              </Link>
            </div>
          ) : (
            <>
              <h1 className="kz-section-title text-2xl sm:text-3xl">reset your password</h1>
              <p className="kz-section-sub mb-6">
                remember it?{' '}
                <Link to="/login" className="text-kartz-amber hover:underline font-semibold">
                  log in instead
                </Link>
              </p>

              <form onSubmit={submit} className="space-y-4" noValidate>
                {err && (
                  <div className="kz-error-banner" role="alert">
                    <span className="mt-0.5 flex-shrink-0">⚠</span>
                    <div className="flex-1">
                      <strong className="font-semibold">couldn't send link:</strong> {err}
                    </div>
                  </div>
                )}

                <div>
                  <label className="kz-label" htmlFor="forgot-email">your email</label>
                  <div className="relative">
                    <Mail
                      size={16}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-kartz-mute pointer-events-none"
                    />
                    <input
                      id="forgot-email"
                      className="kz-input pl-10"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      autoFocus
                      required
                    />
                  </div>
                  <p className="kz-field-hint is-mute mt-1.5">
                    we'll email you a one-time link to set a new password.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="kz-btn w-full justify-center mt-2"
                >
                  {loading ? <Loader2 size={16} className="animate-spin" /> : 'send reset link'}
                </button>

                <p className="text-xs text-kartz-mute text-center">
                  no account?{' '}
                  <Link to="/signup" className="text-kartz-amber hover:underline">
                    create one
                  </Link>
                </p>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
