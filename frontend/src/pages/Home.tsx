// Home.tsx - landing page: hero, search, newest work, how the money splits
import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { getCatalogue } from '../firebase-services';
import ArtCard, { ArtGrid, ArtGridSkeleton } from '../components/ArtCard';
import ArtImage from '../components/ArtImage';
import Pattern from '../components/Pattern';
import Seo from '../components/Seo';
import { artistOf, formatRWF } from '../components/format';
import { useAuth } from '../auth-firebase';
import { DEFAULT_DESCRIPTION, DEFAULT_TITLE, SITE_NAME, SITE_URL } from '../site.config';
import { CATEGORIES, type Artwork } from '../types';

const SITE_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', name: SITE_NAME, url: `${SITE_URL}/` },
    {
      '@type': 'Organization',
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      logo: `${SITE_URL}/favicon.svg`,
      description: DEFAULT_DESCRIPTION,
    },
  ],
};

export default function Home(): React.ReactElement {
  const { user } = useAuth();
  const nav = useNavigate();
  const [items, setItems] = useState<Artwork[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [err, setErr] = useState<string>('');
  const [q, setQ] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    getCatalogue(9)
      .then((list) => !cancelled && setItems(list))
      .catch(() => !cancelled && setErr('Could not load artworks. Refresh the page to try again.'))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const sellLink = !user ? '/signup' : user.role === 'user' ? '/become-artist' : '/upload';
  const featured = items.find((a) => !a.sold && a.imageUrl);
  const rest = items.filter((a) => a !== featured).slice(0, 8);

  function onSearch(e: React.FormEvent): void {
    e.preventDefault();
    const term = q.trim();
    nav(term ? `/explore?q=${encodeURIComponent(term)}` : '/explore');
  }

  return (
    <>
      <Seo title={DEFAULT_TITLE} description={DEFAULT_DESCRIPTION} jsonLd={SITE_LD} />

      <section className="grid lg:grid-cols-2 border-b border-line">
        <div className="px-4 sm:px-6 lg:pl-8 lg:pr-12 py-12 sm:py-16 lg:py-20 flex flex-col justify-center w-full max-w-[40rem] lg:ml-auto">
          <h1 className="font-display text-[2.6rem] leading-[1.02] sm:text-6xl xl:text-7xl font-extrabold tracking-tight">
            Original art from Rwanda.
          </h1>
          <p className="mt-5 text-lg text-mute max-w-md">
            Buy paintings, drawings, photography and sculpture straight from the artists who made them.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/explore" className="kz-btn text-base px-6 py-3" data-track="hero_browse">
              Browse art
            </Link>
            <Link to={sellLink} className="kz-btn-ghost text-base px-6 py-3" data-track="hero_sell">
              Sell your art
            </Link>
          </div>
        </div>

        <div className="relative h-64 sm:h-80 lg:h-[min(620px,calc(100dvh-65px))]">
          {featured ? (
            <Link to={`/art/${featured._id}`} data-track="hero_featured" className="group block h-full">
              <ArtImage src={featured.imageUrl} alt={featured.title} eager className="w-full h-full object-cover" />
              <span className="absolute left-0 bottom-0 max-w-full bg-paper text-ink px-5 py-3">
                <span className="block font-semibold truncate group-hover:text-accent">{featured.title}</span>
                <span className="block text-sm text-mute">
                  {[artistOf(featured).name, formatRWF(featured.price)].filter(Boolean).join(', ')}
                </span>
              </span>
            </Link>
          ) : (
            <Pattern size={206} />
          )}
        </div>
      </section>

      <section aria-label="Find art" className="border-b border-line bg-panel">
        <div className="kz-page py-6 flex flex-col lg:flex-row lg:items-center gap-4">
          <form onSubmit={onSearch} role="search" className="flex flex-1">
            <label htmlFor="home-search" className="sr-only">Search by title or artist</label>
            <input
              id="home-search"
              type="search"
              className="kz-input border-r-0"
              placeholder="Search by title or artist"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <button type="submit" className="kz-btn px-4" aria-label="Search" data-track="home_search">
              <Search size={18} />
            </button>
          </form>
          <div className="flex gap-2 overflow-x-auto -mx-4 px-4 lg:mx-0 lg:px-0">
            {CATEGORIES.filter((c) => c !== 'other').map((c) => (
              <Link key={c} to={`/explore?category=${c}`} className="kz-chip shrink-0">{c}</Link>
            ))}
          </div>
        </div>
      </section>

      <section className="kz-page py-16 md:py-20">
        <div className="flex items-end justify-between gap-4 mb-8">
          <h2 className="kz-title">New on Kartz</h2>
          {rest.length > 0 && (
            <Link to="/explore" className="kz-link inline-flex items-center gap-1.5 shrink-0">
              See all <ArrowRight size={16} />
            </Link>
          )}
        </div>

        {loading && <ArtGridSkeleton />}
        {err && <p className="text-bad" role="alert">{err}</p>}
        {!loading && !err && rest.length > 0 && (
          <ArtGrid>
            {rest.map((a) => <ArtCard key={a._id} art={a} />)}
          </ArtGrid>
        )}
        {!loading && !err && rest.length === 0 && (
          <div className="kz-card p-8 sm:p-12 max-w-2xl">
            <p className="text-xl font-semibold">
              {featured ? 'That is everything for now.' : 'The first artworks are on their way.'}
            </p>
            <p className="mt-2 text-mute">
              Are you an artist? List your work now and it will be shown here at the top of the page.
            </p>
          </div>
        )}
      </section>

      <section className="border-y border-line bg-panel">
        <div className="kz-page py-16 md:py-20">
          <h2 className="kz-title">Artists keep 95%</h2>
          <p className="kz-sub max-w-xl">When a piece sells for 100,000 RWF, this is where the money goes.</p>
          <div className="mt-8 flex h-24 sm:h-28">
            <div className="flex-1 bg-ink text-paper p-4 flex flex-col justify-end">
              <span className="font-display text-2xl sm:text-4xl font-extrabold tabular-nums">95,000 RWF</span>
              <span className="text-sm">to the artist</span>
            </div>
            <div className="w-[5%] bg-accent" aria-hidden="true" />
          </div>
          <p className="mt-2 text-sm text-right">
            <strong className="tabular-nums">5,000 RWF</strong> to run Kartz
          </p>
        </div>
      </section>
    </>
  );
}
