// Footer.tsx - pattern band, main links, analytics choice
import React from 'react';
import { Link } from 'react-router-dom';
import { analyticsConfigured, CONSENT_OPEN_EVENT } from '../analytics';
import AuthLink from './AuthLink';
import Logo from './Logo';
import LivePattern from './LivePattern';

export default function Footer(): React.ReactElement {
  return (
    <footer className="mt-20">
      <div className="h-10">
        <LivePattern size={40} />
      </div>
      <div className="kz-page py-10 flex flex-col sm:flex-row gap-6 sm:items-center justify-between">
        <div>
          <Logo />
          <p className="mt-2 text-sm text-mute">Original art from Rwanda. Artists keep 95% of every sale.</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium">
          <Link to="/explore" className="hover:text-accent">Browse art</Link>
          <AuthLink to="/signup" className="hover:text-accent">Sign up</AuthLink>
          <AuthLink to="/login" className="hover:text-accent">Log in</AuthLink>
          {analyticsConfigured && (
            <button
              type="button"
              className="hover:text-accent"
              onClick={() => window.dispatchEvent(new Event(CONSENT_OPEN_EVENT))}
            >
              Cookie settings
            </button>
          )}
        </nav>
      </div>
    </footer>
  );
}
