// ArtistProfile.tsx - public artist page, built from the artist's artworks
// (user profiles themselves are private in Firestore).
import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { getArtworksByArtist } from '../firebase-services';
import ArtCard, { ArtGrid, ArtGridSkeleton } from '../components/ArtCard';
import Seo from '../components/Seo';
import { artistOf } from '../components/format';
import type { Artwork } from '../types';

export default function ArtistProfile(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const [items, setItems] = useState<Artwork[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [err, setErr] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErr('');
    getArtworksByArtist(id || '')
      .then((list) => !cancelled && setItems(list))
      .catch(() => !cancelled && setErr('Could not load this artist. Refresh the page to try again.'))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [id]);

  const name = items.map((a) => artistOf(a).name).find(Boolean) || 'Kartz artist';

  return (
    <div className="kz-page py-10">
      {!loading && (
        <Seo
          title={`${name}: original art for sale | Kartz`}
          description={`See and buy original artworks by ${name} on Kartz.`}
          image={items.map((a) => a.imageUrl).find((u) => /^https?:/.test(u))}
          noindex={items.length === 0}
        />
      )}
      <Link to="/explore" className="kz-back"><ArrowLeft size={16} /> All art</Link>

      {loading ? (
        <div className="mt-10"><ArtGridSkeleton count={4} /></div>
      ) : err ? (
        <p className="mt-10 text-bad" role="alert">{err}</p>
      ) : items.length === 0 ? (
        <div className="kz-empty kz-card mt-10"><p>This artist has no artworks on Kartz.</p></div>
      ) : (
        <>
          <h1 className="kz-title mt-6">{name}</h1>
          <p className="kz-sub mb-10">{items.length} {items.length === 1 ? 'artwork' : 'artworks'}</p>
          <ArtGrid>
            {items.map((a) => <ArtCard key={a._id} art={a} />)}
          </ArtGrid>
        </>
      )}
    </div>
  );
}
