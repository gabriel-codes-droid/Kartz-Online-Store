// ArtImage.tsx - artwork photo with an on-brand fallback when it is missing or broken
import React, { useEffect, useState } from 'react';
import Pattern from './Pattern';

interface ArtImageProps {
  src?: string;
  alt: string;
  className?: string;
  eager?: boolean;
}

export default function ArtImage({ src, alt, className = '', eager }: ArtImageProps): React.ReactElement {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);

  if (!src || failed) {
    return (
      <div role="img" aria-label={`${alt} (image unavailable)`} className={`overflow-hidden opacity-30 ${className}`}>
        <Pattern size={60} />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      className={className}
      onError={() => setFailed(true)}
    />
  );
}
