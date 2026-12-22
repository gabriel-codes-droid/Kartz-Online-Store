// Logo.tsx - wordmark with the nested-diamond mark (also public/favicon.svg)
import React from 'react';

export default function Logo(): React.ReactElement {
  return (
    <span className="kz-logo inline-flex items-center gap-2 text-ink">
      <svg viewBox="0 0 32 32" className="w-6 h-6" aria-hidden="true">
        <path d="M16 0 32 16 16 32 0 16Z" fill="rgb(var(--ink))" />
        <path d="M16 6 26 16 16 26 6 16Z" fill="rgb(var(--paper))" />
        <path d="M16 11 21 16 16 21 11 16Z" fill="rgb(var(--accent))" />
      </svg>
      <span className="font-display text-xl font-extrabold tracking-tight">Kartz</span>
    </span>
  );
}
