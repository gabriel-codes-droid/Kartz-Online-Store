// ForgotPassword.tsx - request a password reset email.
// Always shows a success state regardless of whether the email is on
// file (the backend is designed to not leak which addresses exist),
// but the messaging stays honest about what happens next.
import React, { useState } from 'react';
import { Mail, ArrowLeft, ShieldCheck, Check, Loader2 } from 'lucide-react';
import { requestPasswordReset } from '../firebase-services';
import AuthLink from '../components/AuthLink';
import AuthSide from '../components/AuthSide';

export default function ForgotPassword(): React.ReactElement {
  const [email, setEmail] = useState<string>('');
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [err, setErr] = useState<string>('');

  async function submit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setErr('');
    if (!email.trim()) {
      setErr('Email is required');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErr('Please enter a valid email');
      return;
    }
    setLoading(true);
    try {
      await requestPasswordReset(email.trim());
      setSubmitted(true);
    } catch (e2) {
      const { code } = e2 as { code?: string };
      // Do not reveal whether an address has an account.
      if (code === 'auth/user-not-found') setSubmitted(true);
      else if (code === 'auth/too-many-requests') setErr('Too many tries. Wait a few minutes and try again.');
      else setErr('Something went wrong. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="kz-auth-shell">
      <AuthSide
        title="Forgot your password?"
        text="Enter the email you signed up with and we will send you a link to choose a new one."
        points={[
          'The link works once and expires after 1 hour',
          'If you did not ask for it, ignore the email',
        ]}
      />

      <div className="kz-auth-form-wrap">
        <div className="w-full max-w-md">
          {submitted ? (
            <div className="kz-fade-up">
              <div className="kz-success-banner" role="status">
                <Check size={18} className="flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <strong className="font-semibold">Check your email.</strong>{' '}
                  If <span>{email}</span> is on file,
                  you will get a reset link soon. It expires in 1 hour.
                </div>
              </div>
              <h1 className="kz-title mt-6">Email sent</h1>
              <p className="kz-sub mb-6">
                Didn't get it? Check your spam folder, or
                <button
                  type="button"
                  className="kz-link ml-1"
                  onClick={() => {
                    setSubmitted(false);
                    setEmail('');
                  }}
                >
                  try a different email
                </button>
                .
              </p>
              <AuthLink to="/login" className="kz-btn-ghost w-full justify-center">
                <ArrowLeft size={14} /> Back to log in
              </AuthLink>
            </div>
          ) : (
            <>
              <h1 className="kz-title">Reset your password</h1>
              <p className="kz-sub mb-6">
                Remember it?{' '}
                <AuthLink to="/login" className="kz-link">
                  Log in instead
                </AuthLink>
              </p>

              <form onSubmit={submit} className="space-y-4" noValidate>
                {err && (
                  <div className="kz-error-banner" role="alert">
                    <div className="flex-1">
                      <strong className="font-semibold">Couldn't send link:</strong> {err}
                    </div>
                  </div>
                )}

                <div>
                  <label className="kz-label" htmlFor="forgot-email">Your email</label>
                  <div className="relative">
                    <Mail
                      size={16}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-mute pointer-events-none"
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
                    We'll email you a one-time link to set a new password.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="kz-btn w-full justify-center mt-2"
                >
                  {loading ? <Loader2 size={16} className="animate-spin" /> : 'Send reset link'}
                </button>

                <p className="text-xs text-mute text-center">
                  No account?{' '}
                  <AuthLink to="/signup" className="kz-link">
                    Create one
                  </AuthLink>
                </p>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
