// ArtworkDetail.tsx - single artwork view, buy button, sold state
import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Heart, Share2 } from 'lucide-react';
import api from '../api';
import { track, trackArt } from '../analytics';
import { useAuth } from '../auth-firebase';
import { getArtwork } from '../firebase-services';
import { artistOf, formatRWF, timeAgo } from '../components/format';
import ArtImage from '../components/ArtImage';
import BuyModal from '../components/BuyModal';
import Seo from '../components/Seo';
import { SITE_URL } from '../site.config';
import type { Artwork } from '../types';

function productLd(art: Artwork, artist: string, url: string): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: art.title,
    ...(art.imageUrl && { image: [art.imageUrl] }),
    ...(art.description && { description: art.description }),
    category: art.category,
    ...(artist && { brand: { '@type': 'Brand', name: artist } }),
    offers: {
      '@type': 'Offer',
      url,
      price: art.price,
      priceCurrency: 'RWF',
      availability: `https://schema.org/${art.sold ? 'SoldOut' : 'InStock'}`,
    },
  };
}

export default function ArtworkDetail(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const nav = useNavigate();
  const [art, setArt] = useState<Artwork | null>(null);
  const [err, setErr] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [showBuy, setShowBuy] = useState<boolean>(false);
  const [liked, setLiked] = useState<boolean>(false);
  const [likeCount, setLikeCount] = useState<number>(0);
  const [shareMsg, setShareMsg] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErr('');
    setArt(null);
    getArtwork(id || '')
      .then((a) => {
        if (cancelled) return;
        setArt(a);
        setLikeCount(a.likes || 0);
        trackArt('view_item', a);
      })
      .catch((e: Error) => {
        if (cancelled) return;
        setErr(
          /not found/i.test(e.message)
            ? 'This artwork is not on Kartz any more.'
            : 'Could not load this artwork. Refresh the page to try again.',
        );
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    setLiked(!!(user && art?.likedBy?.includes(user.id)));
  }, [user, art]);

  function goLogin(): void {
    nav('/login?next=' + encodeURIComponent(window.location.pathname));
  }

  function onBuyClick(): void {
    if (!user) return goLogin();
    if (art) trackArt('begin_checkout', art);
    setShowBuy(true);
  }

  async function handleLike(): Promise<void> {
    if (!user) return goLogin();
    try {
      const { data } = await api.post<{ artwork: Artwork; liked: boolean }>(
        `/artworks/${id}/like`
      );
      setLikeCount(data.artwork.likes || 0);
      setLiked(data.liked);
      if (data.liked && art) trackArt('add_to_wishlist', art);
    } catch {
      // Silently fail on like error
    }
  }

  async function handleShare(): Promise<void> {
    const url = window.location.origin + window.location.pathname;
    try {
      if (navigator.share) {
        await navigator.share({ title: art?.title || 'Artwork', url });
      } else {
        await navigator.clipboard.writeText(url);
        setShareMsg('Link copied');
        setTimeout(() => setShareMsg(''), 2500);
      }
      track('share', { content_type: 'artwork', item_id: id });
    } catch {
      // closed the share sheet, or the browser blocked it
    }
  }

  if (loading) {
    return (
      <div className="kz-page py-10 grid md:grid-cols-[1.4fr_1fr] gap-10" role="status" aria-label="Loading artwork">
        <div className="kz-skeleton aspect-square" />
        <div className="space-y-4">
          <div className="kz-skeleton h-10 w-3/4" />
          <div className="kz-skeleton h-6 w-1/2" />
        </div>
      </div>
    );
  }

  if (err || !art) {
    return (
      <div className="kz-page py-20">
        <Seo title="Artwork unavailable | Kartz" noindex />
        <h1 className="kz-title">Artwork unavailable</h1>
        <p className="kz-sub">{err}</p>
        <Link to="/explore" className="kz-btn mt-6">Browse art</Link>
      </div>
    );
  }

  const { id: artistId, name: artistName } = artistOf(art);
  const isOwner = !!(user && artistId && artistId === user.id);
  const price = formatRWF(art.price);
  const summary =
    art.description?.replace(/\s+/g, ' ').trim().slice(0, 155) ||
    `Original ${art.category}${artistName ? ` by ${artistName}` : ''}, ${price}. Buy it on Kartz.`;

  return (
    <div className="kz-page py-8">
      <Seo
        title={`${art.title}${artistName ? ` by ${artistName}` : ''} | Kartz`}
        description={summary}
        image={art.imageUrl || undefined}
        jsonLd={productLd(art, artistName, `${SITE_URL}/art/${id}`)}
      />
      <Link to="/explore" className="kz-back"><ArrowLeft size={16} /> All art</Link>

      <div className="grid md:grid-cols-[1.4fr_1fr] gap-8 lg:gap-14 mt-5 items-start">
        <div className="bg-panel border border-line flex items-center justify-center min-h-[320px]">
          <ArtImage
            src={art.imageUrl}
            alt={art.title}
            eager
            className="w-full h-full min-h-[320px] max-h-[78vh] object-contain !bg-transparent"
          />
        </div>

        <div className="md:sticky md:top-24">
          <h1 className="font-display text-3xl lg:text-4xl font-extrabold tracking-tight leading-tight break-words">
            {art.title}
          </h1>
          <p className="mt-2 text-mute">
            {artistId && (
              <Link to={`/artist/${artistId}`} className="kz-link text-ink">
                {artistName || 'View the artist'}
              </Link>
            )}
          </p>
          <p className="mt-6 text-3xl font-bold tabular-nums">{price}</p>

          {art.sold ? (
            <div className="mt-6 border-l-4 border-ink bg-panel p-4">
              <p className="font-semibold">This piece has been sold.</p>
              <Link to="/explore" className="kz-link text-sm mt-1 inline-block">See what is available</Link>
            </div>
          ) : isOwner ? (
            <p className="mt-6 border-l-4 border-ink bg-panel p-4">This is your listing.</p>
          ) : (
            <button onClick={onBuyClick} className="kz-btn w-full mt-6 text-base py-3.5" data-track="buy">
              Buy with mobile money
            </button>
          )}
          <p className="mt-3 text-sm text-mute">The artist keeps 95% of the price.</p>

          <div className="flex items-center gap-2 mt-6">
            <button
              onClick={handleLike}
              className={`kz-btn-ghost px-4 ${liked ? '!border-accent !text-accent hover:!text-paper' : ''}`}
              aria-pressed={liked}
              aria-label={`Like, ${likeCount} so far`}
              data-track="like"
            >
              <Heart size={16} fill={liked ? 'currentColor' : 'none'} /> {likeCount}
            </button>
            <button onClick={handleShare} className="kz-btn-ghost px-4">
              <Share2 size={16} /> Share
            </button>
            <span role="status" className="text-sm text-mute">{shareMsg}</span>
          </div>

          <div className="mt-8 pt-6 border-t border-line">
            <h2 className="font-semibold">About this piece</h2>
            <p className="mt-2 text-mute whitespace-pre-wrap break-words leading-relaxed">
              {art.description || 'The artist has not added a description.'}
            </p>
            <p className="mt-4 text-sm text-mute">
              <span className="capitalize">{art.category}</span>, listed {timeAgo(art.createdAt)}
            </p>
          </div>
        </div>
      </div>
      {showBuy && <BuyModal art={art} onClose={() => setShowBuy(false)} />}
    </div>
  );
}
