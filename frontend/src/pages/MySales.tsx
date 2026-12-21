// MySales.tsx - artist's sales history
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMySales } from '../firebase-services';
import ArtImage from '../components/ArtImage';
import Spinner from '../components/Spinner';
import StatusPill from '../components/StatusPill';
import { formatRWF, timeAgo } from '../components/format';
import type { Artwork, Order, User } from '../types';

interface Row {
  order: Order;
  art: Partial<Artwork>;
  buyer: Partial<User>;
}

function artFrom(o: Order): Partial<Artwork> {
  if (o.artworkId && typeof o.artworkId === 'object') return o.artworkId;
  return {};
}

function buyerFrom(o: Order): Partial<User> {
  if (o.buyerId && typeof o.buyerId === 'object') return o.buyerId;
  return {};
}

export default function MySales(): React.ReactElement {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [err, setErr] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const items = await getMySales();
        if (!cancelled)
          setRows(
            items.map((o) => ({
              order: o,
              art: artFrom(o),
              buyer: buyerFrom(o),
            }))
          );
      } catch {
        if (!cancelled) setErr('Could not load your sales');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
      <h1 className="kz-title">Your sales</h1>
      <p className="kz-sub mb-8">
        Every piece you sold: earnings, commission and payment status.
      </p>

      {loading && (
        <div className="p-10 text-mute">
          <Spinner />
        </div>
      )}
      {err && <p className="text-bad">{err}</p>}
      {!loading && !err && rows.length === 0 && (
        <p className="text-mute">No sales yet. Upload your first piece.</p>
      )}

      <div className="space-y-3">
        {rows.map(({ order, art, buyer }) => {
          return (
            <Link
              to={`/order/${order.id}`}
              key={order.id}
              className="kz-card p-3 flex items-center gap-4 hover:border-accent/60"
            >
              <div className="w-20 h-16 bg-panel rounded-md overflow-hidden flex-shrink-0">
                <ArtImage
                  src={art.imageUrl}
                  alt={art.title || 'Artwork'}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-display text-ink truncate">
                  {art.title || 'Artwork'}
                </p>
                <p className="text-xs text-mute">
                  Buyer: {buyer.username || buyer.email || 'unknown'},{' '}
                  {timeAgo(order.createdAt)}
                </p>
                <p className="text-xs text-mute">
                  Commission {formatRWF(order.commission)}, you earn{' '}
                  <span className="text-accent">
                    {formatRWF(order.artistEarnings)}
                  </span>
                </p>
              </div>
              <div className="text-right flex flex-col items-end gap-1">
                <p className="font-bold tabular-nums">
                  {formatRWF(order.amount)}
                </p>
                <StatusPill s={order.status} />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
