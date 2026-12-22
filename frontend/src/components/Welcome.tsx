// Welcome.tsx - full-screen greeting after logging in or signing up. A diamond
// grows from the button, covers the page while it changes, then opens again.
import React, { useEffect, useRef, useState } from 'react';
import { centreOf, diamond, diamondHole, EASE, edgeWidth, fullReach, prefersCalm, type Point } from '../motion';

const COVER_MS = 520;
const RED_LEAD_MS = 110;
const HOLD_MS = 1150;
const OPEN_MS = 650;

interface Greeting {
  name: string;
  isNew: boolean;
  from: Point;
  onCovered: () => void;
}

let show: ((g: Greeting) => void) | null = null;

/** Plays the greeting. Resolves once the page is hidden, so it can be changed. */
export function playWelcome(name: string, options: { isNew?: boolean; from?: Element | null } = {}): Promise<void> {
  if (!show || prefersCalm()) return Promise.resolve();
  const from = options.from?.isConnected
    ? centreOf(options.from)
    : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  return new Promise((onCovered) => show?.({ name, isNew: !!options.isNew, from, onCovered }));
}

const RINGS = ['--pattern-white', '--pattern-ink', '--pattern-white', '--pattern-red'];

export default function Welcome(): React.ReactElement {
  const [greeting, setGreeting] = useState<Greeting | null>(null);
  const red = useRef<HTMLDivElement>(null);
  const ink = useRef<HTMLDivElement>(null);

  useEffect(() => {
    show = setGreeting;
    return () => { show = null; };
  }, []);

  useEffect(() => {
    if (!greeting || !red.current || !ink.current) return;
    const layers = [red.current, ink.current];
    const { from, onCovered } = greeting;
    const timers: number[] = [];
    let opening = false;

    const reach = fullReach(from);
    layers.forEach((el, i) => el.animate(
      { clipPath: [diamond(from, 0), diamond(from, reach)] },
      { duration: COVER_MS, delay: i * RED_LEAD_MS, easing: EASE, fill: 'both' },
    ));

    function open(): void {
      if (opening) return;
      opening = true;
      const middle = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
      const full = fullReach(middle);
      // Ink opens ahead of the red, which leaves the same red edge as the theme switch.
      [full, full + edgeWidth()].forEach((r, i) => layers[i].animate(
        { clipPath: [diamondHole(middle, 0), diamondHole(middle, r)] },
        { duration: OPEN_MS, easing: EASE, fill: 'both' },
      ));
      timers.push(window.setTimeout(() => setGreeting(null), OPEN_MS));
    }

    timers.push(window.setTimeout(() => {
      onCovered();
      timers.push(window.setTimeout(open, HOLD_MS));
      // Anyone in a hurry can skip the greeting.
      window.addEventListener('pointerdown', open);
      window.addEventListener('keydown', open);
    }, COVER_MS + RED_LEAD_MS));

    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener('pointerdown', open);
      window.removeEventListener('keydown', open);
    };
  }, [greeting]);

  return (
    <div role="status">
      {greeting && (
        <div className="kz-welcome">
          <div ref={red} className="absolute inset-0 bg-[rgb(var(--pattern-red))]" />
          <div ref={ink} className={`kz-welcome-front ${greeting.isNew ? 'gap-16 sm:gap-24' : 'gap-10'}`}>
            <svg viewBox="-50 -50 100 100" className="kz-mark" aria-hidden="true">
              {greeting.isNew && Array.from({ length: 8 }, (_, i) => (
                <g key={i} transform={`rotate(${i * 45})`}>
                  <path className="kz-spark" d="M0-7 7 0 0 7-7 0Z" fill={`rgb(var(${i % 2 ? '--pattern-white' : '--pattern-red'}))`} />
                </g>
              ))}
              {RINGS.map((fill, i) => {
                const r = 48 - i * 12;
                return (
                  <path
                    key={fill + i}
                    className="kz-mark-ring"
                    style={{ animationDelay: `${380 + i * 90}ms` }}
                    fill={`rgb(var(${fill}))`}
                    d={`M0 ${-r}L${r} 0L0 ${r}L${-r} 0Z`}
                  />
                );
              })}
            </svg>
            <p className="kz-welcome-text">
              <span className="block text-lg sm:text-xl font-medium">
                {greeting.isNew ? 'Welcome to Kartz,' : 'Welcome back,'}
              </span>
              <span className="kz-welcome-name">{greeting.name}</span>
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
