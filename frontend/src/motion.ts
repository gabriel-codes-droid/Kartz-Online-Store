// motion.ts - the diamond-shaped transitions shared by the theme switch,
// the account links and the welcome screen.
export const EASE = 'cubic-bezier(0.65, 0, 0.25, 1)';

export interface Point {
  x: number;
  y: number;
}

export function prefersCalm(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function centreOf(el: Element): Point {
  const b = el.getBoundingClientRect();
  return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
}

/** How far a diamond at p must reach to cover the whole window. */
export function fullReach({ x, y }: Point): number {
  return Math.max(x, window.innerWidth - x) + Math.max(y, window.innerHeight - y);
}

/** Width of the red edge that follows an opening diamond. */
export function edgeWidth(): number {
  return Math.max(28, Math.min(window.innerWidth, window.innerHeight) * 0.07);
}

// Diamond around p reaching r in every direction, as polygon points.
function points({ x, y }: Point, r: number): string {
  return `${x}px ${y - r}px, ${x + r}px ${y}px, ${x}px ${y + r}px, ${x - r}px ${y}px, ${x}px ${y - r}px`;
}

/** Clip path that shows only the diamond. */
export function diamond(p: Point, r: number): string {
  return `polygon(${points(p, r)})`;
}

/** Clip path that shows everything except the diamond. */
export function diamondHole(p: Point, r: number): string {
  const w = window.innerWidth;
  const h = window.innerHeight;
  return `polygon(evenodd, 0px 0px, ${w}px 0px, ${w}px ${h}px, 0px ${h}px, 0px 0px, ${points(p, r)}, 0px 0px)`;
}

type TransitionDocument = Document & {
  startViewTransition?: (update: () => void) => { ready: Promise<void>; finished: Promise<void> };
};

/**
 * Runs `update` and opens the result as a growing diamond with a red edge.
 * `update` must change the page synchronously (use flushSync).
 */
export function changeThroughDiamond(from: Point, update: () => void): void {
  const doc = document as TransitionDocument;
  if (!doc.startViewTransition || prefersCalm()) {
    update();
    return;
  }
  const html = document.documentElement;
  html.classList.add('kz-switching');
  const change = doc.startViewTransition(update);
  change.ready
    .then(() => {
      const full = fullReach(from);
      const options = { duration: 750, easing: EASE, fill: 'both' as const };
      html.animate(
        { clipPath: [diamond(from, 0), diamond(from, full)] },
        { ...options, pseudoElement: '::view-transition-new(root)' },
      );
      // The old page opens slightly ahead, so the red behind it shows as an edge.
      html.animate(
        { clipPath: [diamondHole(from, 0), diamondHole(from, full + edgeWidth())] },
        { ...options, pseudoElement: '::view-transition-old(root)' },
      );
    })
    .catch(() => undefined);
  change.finished.catch(() => undefined).then(() => html.classList.remove('kz-switching'));
}
