// ConsentBanner.tsx - asks before Google Analytics loads. Hidden until GA is configured.
import React, { useEffect, useState } from 'react';
import { analyticsConfigured, CONSENT_OPEN_EVENT, getConsent, setConsent } from '../analytics';

export default function ConsentBanner(): React.ReactElement | null {
  const [open, setOpen] = useState(analyticsConfigured && getConsent() === null);

  useEffect(() => {
    const show = (): void => setOpen(true);
    window.addEventListener(CONSENT_OPEN_EVENT, show);
    return () => window.removeEventListener(CONSENT_OPEN_EVENT, show);
  }, []);

  if (!open || !analyticsConfigured) return null;

  const choose = (v: 'granted' | 'denied'): void => {
    setConsent(v);
    setOpen(false);
  };

  return (
    <div
      role="region"
      aria-label="Analytics consent"
      className="fixed inset-x-4 bottom-4 z-40 sm:left-auto sm:max-w-sm bg-panel border border-ink p-5"
    >
      <p className="text-sm leading-relaxed">
        Can we use Google Analytics cookies to see which pages and artworks people visit?
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" className="kz-btn-ghost" onClick={() => choose('denied')}>No thanks</button>
        <button type="button" className="kz-btn-ghost" onClick={() => choose('granted')}>Allow</button>
      </div>
    </div>
  );
}
