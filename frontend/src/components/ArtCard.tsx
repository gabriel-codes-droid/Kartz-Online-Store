// ArtCard.tsx - one artwork in a grid: picture first, facts underneath
import React from 'react';
import { Link } from 'react-router-dom';
import { trackArt } from '../analytics';
import type { Artwork } from '../types';
import ArtImage from './ArtImage';
import { artistOf, formatRWF } from './format';

export function ArtGrid({ children }: { children: React.ReactNode }): React.ReactElement {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 sm:gap-x-6 gap-y-10">{children}</div>
  );
}

export function ArtGridSkeleton({ count = 8 }: { count?: number }): React.ReactElement {
  return (
    <div role="status" aria-label="Loading artworks">
      <ArtGrid>
        {Array.from({ length: count }, (_, i) => (
          <div key={i}>
            <div className="kz-skeleton aspect-[4/5]" />
            <div className="kz-skeleton h-4 w-3/4 mt-3" />
            <div className="kz-skeleton h-4 w-1/3 mt-2" />
          </div>
        ))}
      </ArtGrid>
    </div>
  );
}

export default function ArtCard({ art }: { art: Artwork }): React.ReactElement {
  const title = art.title || 'Untitled';
  const { name } = artistOf(art);

  return (
    <Link
      to={`/art/${art._id || art.id}`}
      onClick={() => trackArt('select_item', art)}
      className="group block min-w-0"
    >
      <div className="kz-reveal relative aspect-[4/5] overflow-hidden bg-line">
        <ArtImage
          src={art.imageUrl}
          alt={title}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        {art.sold && (
          <span className="absolute left-0 bottom-0 bg-ink text-paper px-3 py-1.5 text-sm font-semibold">
            Sold
          </span>
        )}
      </div>
      <h3 className="mt-3 font-semibold leading-snug truncate group-hover:text-accent">{title}</h3>
      <p className="text-sm text-mute truncate">
        {name && <>{name}, </>}
        <span className={name ? '' : 'capitalize'}>{art.category}</span>
      </p>
      <p className={`mt-1 font-semibold tabular-nums ${art.sold ? 'text-mute line-through' : ''}`}>
        {formatRWF(art.price)}
      </p>
    </Link>
  );
}
