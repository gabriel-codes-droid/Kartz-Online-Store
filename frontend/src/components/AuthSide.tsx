// AuthSide.tsx - pattern + message panel beside the account forms (desktop only)
import React from 'react';
import LivePattern from './LivePattern';

interface AuthSideProps {
  title: string;
  text: string;
  points?: string[];
  /** Sends ripples through the pattern while the form is working. */
  busy?: boolean;
}

export default function AuthSide({ title, text, points = [], busy = false }: AuthSideProps): React.ReactElement {
  return (
    <aside className="hidden lg:flex flex-col border-r border-line bg-panel">
      <div className="flex-1 min-h-[200px]">
        <LivePattern size={150} rippling={busy} />
      </div>
      <div className="p-10 xl:p-12">
        <p className="font-display text-3xl xl:text-4xl font-extrabold tracking-tight leading-tight">{title}</p>
        <p className="mt-3 text-mute max-w-md">{text}</p>
        {points.length > 0 && (
          <ul className="mt-5 space-y-2 text-sm">
            {points.map((p) => (
              <li key={p} className="flex gap-3">
                <span className="mt-1.5 w-2 h-2 rotate-45 bg-accent shrink-0" aria-hidden="true" />
                {p}
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
