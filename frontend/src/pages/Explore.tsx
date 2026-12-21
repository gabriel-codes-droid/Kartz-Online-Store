// Explore.tsx - search, filter by category, sort. Filters live in the URL so they can be shared.
import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { track } from '../analytics';
import { getCatalogue } from '../firebase-services';
import ArtCard, { ArtGrid, ArtGridSkeleton } from '../components/ArtCard';
import Seo from '../components/Seo';
import { artistOf } from '../components/format';
import { CATEGORIES, type Artwork } from '../types';

const SORTS = [
  { v: 'newest', label: 'Newest first' },
  { v: 'price-asc', label: 'Price, low to high' },
  { v: 'price-desc', label: 'Price, high to low' },
];

export default function Explore(): React.ReactElement {
  const [params, setParams] = useSearchParams();
  const [all, setAll] = useState<Artwork[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [err, setErr] = useState<string>('');

  const q = params.get('q') || '';
  const cat = CATEGORIES.find((c) => c === params.get('category')) || '';
  const sort = params.get('sort') || 'newest';

  function update(key: string, value: string): void {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );
  }

  useEffect(() => {
    let cancelled = false;
    getCatalogue()
      .then((list) => !cancelled && setAll(list))
      .catch(() => !cancelled && setErr('Could not load artworks. Refresh the page to try again.'))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  // Report a search once typing stops.
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const t = setTimeout(() => track('search', { search_term: term }), 900);
    return () => clearTimeout(t);
  }, [q]);

  const items = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = all.filter(
      (a) =>
        (!cat || a.category === cat) &&
        (!term || `${a.title} ${artistOf(a).name}`.toLowerCase().includes(term)),
    );
    if (sort === 'price-asc') list.sort((a, b) => a.price - b.price);
    if (sort === 'price-desc') list.sort((a, b) => b.price - a.price);
    return list;
  }, [all, q, cat, sort]);

  return (
    <div className="kz-page py-10">
      <Seo
        title="Browse original art for sale | Kartz"
        description="Browse original paintings, drawings, photography, digital art and sculpture by artists in Rwanda. Filter by category and price."
      />
      <h1 className="kz-title">Browse art</h1>

      <div className="mt-6 pb-6 border-b border-line flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute pointer-events-none" />
            <input
              type="search"
              className="kz-input pl-10"
              placeholder="Search by title or artist"
              aria-label="Search by title or artist"
              value={q}
              onChange={(e) => update('q', e.target.value)}
            />
          </div>
          <select
            className="kz-input sm:w-56"
            aria-label="Sort artworks"
            value={sort}
            onChange={(e) => update('sort', e.target.value === 'newest' ? '' : e.target.value)}
          >
            {SORTS.map((s) => <option key={s.v} value={s.v}>{s.label}</option>)}
          </select>
        </div>
        <div className="flex gap-2 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0" role="group" aria-label="Category">
          {(['', ...CATEGORIES] as const).map((c) => (
            <button
              key={c || 'all'}
              type="button"
              aria-pressed={cat === c}
              data-track={`filter_${c || 'all'}`}
              className={`kz-chip shrink-0 ${cat === c ? 'is-active' : ''}`}
              onClick={() => update('category', c)}
            >
              {c || 'All'}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6">
        {loading && <ArtGridSkeleton />}
        {err && <p className="text-bad" role="alert">{err}</p>}
        {!loading && !err && (
          <>
            <p className="text-sm text-mute mb-6" aria-live="polite">
              {items.length} {items.length === 1 ? 'artwork' : 'artworks'}
            </p>
            {items.length > 0 ? (
              <ArtGrid>
                {items.map((a) => <ArtCard key={a._id} art={a} />)}
              </ArtGrid>
            ) : (
              <div className="kz-empty kz-card">
                {all.length === 0 ? (
                  <p>No artworks have been listed yet.</p>
                ) : (
                  <>
                    <p>Nothing matches those filters.</p>
                    <button type="button" className="kz-btn-ghost mt-4" onClick={() => setParams({}, { replace: true })}>
                      Clear filters
                    </button>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
