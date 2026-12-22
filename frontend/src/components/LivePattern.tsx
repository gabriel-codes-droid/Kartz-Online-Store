// LivePattern.tsx - the Imigongo pattern as separate diamonds that turn near
// the pointer and ripple outwards when clicked or tapped.
import React, { useEffect, useMemo, useRef, useState } from 'react';

const INK = 'rgb(var(--pattern-ink))';
const WHITE = 'rgb(var(--pattern-white))';
const RED = 'rgb(var(--pattern-red))';
const BOLD = [INK, WHITE, INK, RED];
const LIGHT = [INK, WHITE, INK, WHITE];
const RIPPLE_SPEED = 0.9; // px per ms

interface Tile {
  x: number;
  y: number;
  bold: boolean;
}

export default function LivePattern({
  size = 120,
  rippling = false,
}: {
  size?: number;
  /** Keep sending ripples from the middle. */
  rippling?: boolean;
}): React.ReactElement {
  const box = useRef<SVGSVGElement | null>(null);
  const rippleFromMiddle = useRef<() => void>(() => undefined);
  const [area, setArea] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setArea({ w: Math.ceil(width), h: Math.ceil(height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const tiles = useMemo<Tile[]>(() => {
    const out: Tile[] = [];
    if (!area.w || !area.h) return out;
    const half = size / 2;
    for (let row = 0; row * half <= area.h + half; row++) {
      for (let col = 0; col * half <= area.w + half; col++) {
        if ((row + col) % 2 === 0) out.push({ x: col * half, y: row * half, bold: row % 2 === 1 });
      }
    }
    return out;
  }, [area, size]);

  useEffect(() => {
    const el = box.current;
    if (!el || !tiles.length) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const nodes = Array.from(el.querySelectorAll<SVGGElement>('g'));
    const reach = Math.max(size * 1.4, 90);
    const last = new Array<number>(nodes.length).fill(0);
    let pointer: { x: number; y: number } | null = null;
    let ripple: { x: number; y: number; start: number } | null = null;
    let frame = 0;

    function draw(now: number): void {
      frame = 0;
      const front = ripple ? (now - ripple.start) * RIPPLE_SPEED : 0;
      tiles.forEach((t, i) => {
        let turn = 0;
        if (pointer) turn = Math.max(0, 1 - Math.hypot(t.x - pointer.x, t.y - pointer.y) / reach);
        if (ripple) {
          const gap = Math.abs(Math.hypot(t.x - ripple.x, t.y - ripple.y) - front);
          turn = Math.max(turn, 1 - gap / reach);
        }
        turn = Math.round(turn * 50) / 50;
        if (turn !== last[i]) {
          last[i] = turn;
          nodes[i]?.style.setProperty('--turn', String(turn));
        }
      });
      if (ripple && front > area.w + area.h + reach) ripple = null;
      if (ripple) ask();
    }
    function ask(): void {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function at(e: PointerEvent): { x: number; y: number } {
      const r = el!.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    const move = (e: PointerEvent): void => { pointer = at(e); ask(); };
    const leave = (): void => { pointer = null; ask(); };
    const down = (e: PointerEvent): void => { ripple = { ...at(e), start: performance.now() }; ask(); };

    rippleFromMiddle.current = () => {
      ripple = { x: area.w / 2, y: area.h / 2, start: performance.now() };
      ask();
    };

    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    el.addEventListener('pointercancel', leave);
    el.addEventListener('pointerdown', down);
    return () => {
      cancelAnimationFrame(frame);
      rippleFromMiddle.current = () => undefined;
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
      el.removeEventListener('pointercancel', leave);
      el.removeEventListener('pointerdown', down);
    };
  }, [tiles, area, size]);

  useEffect(() => {
    if (!rippling) return;
    rippleFromMiddle.current();
    const timer = setInterval(() => rippleFromMiddle.current(), 1100);
    return () => clearInterval(timer);
  }, [rippling]);

  return (
    <svg ref={box} className="block w-full h-full overflow-hidden" style={{ background: WHITE }} aria-hidden="true">
      {tiles.map((t) => (
        <g key={`${t.x}-${t.y}`} transform={`translate(${t.x} ${t.y})`}>
          {(t.bold ? BOLD : LIGHT).map((fill, i) => {
            const r = (size / 2) * (t.bold ? 1 - i / 4 : 0.8 - i / 5);
            return <path key={i} className={i ? 'kz-ring' : undefined} fill={fill} d={`M0 ${-r}L${r} 0L0 ${r}L${-r} 0Z`} />;
          })}
        </g>
      ))}
    </svg>
  );
}
