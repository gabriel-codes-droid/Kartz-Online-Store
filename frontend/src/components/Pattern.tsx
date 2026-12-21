// Pattern.tsx - nested diamonds after Imigongo, Rwanda's geometric relief painting.
import React, { useId } from 'react';

const INK = 'rgb(var(--pattern-ink))';
const WHITE = 'rgb(var(--pattern-white))';
const RED = 'rgb(var(--pattern-red))';

function Diamond({ x, y, fills }: { x: number; y: number; fills: string[] }): React.ReactElement {
  return (
    <>
      {fills.map((fill, i) => {
        const r = 50 - i * (50 / fills.length);
        return (
          <path key={i} fill={fill} d={`M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z`} />
        );
      })}
    </>
  );
}

const BOLD = [INK, WHITE, INK, RED];
const LIGHT = [WHITE, INK, WHITE, INK, WHITE];

export default function Pattern({
  className = '',
  size = 120,
}: {
  className?: string;
  size?: number;
}): React.ReactElement {
  const id = useId();
  return (
    <svg className={`block w-full h-full ${className}`} aria-hidden="true">
      <defs>
        <pattern id={id} width={size} height={size} viewBox="0 0 100 100" patternUnits="userSpaceOnUse">
          <rect width="100" height="100" fill={WHITE} />
          {[[0, 0], [100, 0], [0, 100], [100, 100]].map(([x, y]) => (
            <Diamond key={`${x}-${y}`} x={x} y={y} fills={LIGHT} />
          ))}
          <Diamond x={50} y={50} fills={BOLD} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
