// OrderDetail.tsx - single order, status panel, refresh CTA
import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getOrder } from '../firebase-services';
import { ArrowLeft } from 'lucide-react';
import ArtImage from '../components/ArtImage';
import Spinner from '../components/Spinner';
import StatusPill from '../components/StatusPill';
import { formatRWF, timeAgo } from '../components/format';
import type { Artwork, Order, User } from '../types';

function artFrom(o: Order): Partial<Artwork> {
  if (o.artworkId && typeof o.artworkId === 'object') return o.artworkId;
  return {};
}

function buyerFrom(o: Order): Partial<User> & { _id?: string } {
  if (o.buyerId && typeof o.buyerId === 'object')
    return o.buyerId as Partial<User> & { _id?: string };
  return {};
}

function artistFrom(o: Order): Partial<User> & { _id?: string } {
  if (o.artistId && typeof o.artistId === 'object')
    return o.artistId as Partial<User> & { _id?: string };
  return {};
}

export default function OrderDetail(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [verifying, setVerifying] = useState<boolean>(false);
  const [err, setErr] = useState<string>('');
  const [verifyMsg, setVerifyMsg] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (!id) throw new Error('missing order id');
        const found = await getOrder(id);
        if (!cancelled) setOrder(found);
      } catch {
        if (!cancelled) setErr('Order not found');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function refreshStatus(): Promise<void> {
    if (!order) return;
    setVerifying(true);
    setVerifyMsg('');
    try {
      const fresh = await getOrder(order.id);
      setOrder(fresh);
      setVerifyMsg(
        fresh.status === order.status
          ? 'No change yet. MoMo can take a minute to confirm.'
          : 'Status updated.'
      );
    } catch {
      setVerifyMsg('Could not check status');
    } finally {
      setVerifying(false);
    }
  }

  if (loading) {
    return (
      <div className="p-10 text-mute">
        <Spinner />
      </div>
    );
  }
  if (err) return <div className="p-10 text-bad">{err}</div>;
  if (!order) return <></>;

  const art = artFrom(order);
  const buyer = buyerFrom(order);
  const artist = artistFrom(order);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <Link
        to="/orders"
        className="kz-back"
      >
        <ArrowLeft size={16} /> Your orders
      </Link>

      <div className="flex items-center gap-3 flex-wrap">
        <h1 className="kz-title">Order</h1>
        <StatusPill s={order.status} />
        <span className="text-xs text-mute">
          {timeAgo(order.createdAt)}
        </span>
      </div>

      <div className="kz-card p-5 flex flex-col sm:flex-row gap-4">
        <div className="w-full sm:w-40 h-28 bg-panel rounded-md overflow-hidden flex-shrink-0">
          <ArtImage
                  src={art.imageUrl}
                  alt={art.title || 'Artwork'}
            className="w-full h-full object-cover"
          />
        </div>
        <div className="flex-1">
          {art._id ? (
      <Link
              to={`/art/${art._id}`}
              className="font-display text-xl text-ink hover:text-accent"
            >
              {art.title || 'Artwork'}
            </Link>
          ) : (
            <p className="font-display text-xl text-ink">
              {art.title || 'Artwork'}
            </p>
          )}
          {artist._id && (
            <p className="text-sm text-mute">
              by{' '}
              <Link
                to={`/artist/${artist._id}`}
                className="kz-link"
              >
                {artist.displayName || artist.username || 'unknown'}
              </Link>
            </p>
          )}
          <p className="text-xs text-mute mt-1">
            Buyer: {buyer.username || buyer.email || 'unknown'},{' '}
            {order.customerEmail}
          </p>
        </div>
      </div>

      <div className="kz-card p-5">
        <h2 className="font-display text-xl font-bold mb-3">Payment breakdown</h2>
        <div className="grid grid-cols-2 gap-y-2 text-sm">
          <p className="text-mute">Amount</p>
          <p className="text-right font-bold tabular-nums">
            {formatRWF(order.amount)}
          </p>
          <p className="text-mute">Platform commission (5%)</p>
          <p className="text-right">{formatRWF(order.commission)}</p>
          <p className="text-mute">Artist earnings (95%)</p>
          <p className="text-right">{formatRWF(order.artistEarnings)}</p>
          <p className="text-mute">Currency</p>
          <p className="text-right">{order.currency}</p>
          <p className="text-mute">Order ref</p>
          <p className="text-right text-xs break-all">{order.orderRef}</p>
          {order.paymentDetails?.transId && (
            <>
              <p className="text-mute">Momo transaction id</p>
              <p className="text-right text-xs break-all">{order.paymentDetails.transId}</p>
            </>
          )}
          {order.completedAt && (
            <>
              <p className="text-mute">Completed at</p>
              <p className="text-right text-xs">
                {new Date(order.completedAt).toLocaleString()}
              </p>
            </>
          )}
        </div>
      </div>

      {order.status === 'pending_payment' && (
        <div className="kz-card p-5 border-ink">
          <h2 className="font-display text-xl font-bold mb-2">
            Awaiting mobile-money confirmation
          </h2>
          <p className="text-sm text-mute mb-4">
            We created a MoMo charge for{' '}
            <span className="text-ink">{order.customerPhone}</span>. Approve
            the prompt on your phone, then come back and check the status.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={refreshStatus}
              disabled={verifying}
              className="kz-btn-ghost"
            >
              {verifying ? (
                <Spinner size={16} />
              ) : (
                "I've paid, check status"
              )}
            </button>
          </div>
          {verifyMsg && (
            <p className="text-xs text-mute mt-3">{verifyMsg}</p>
          )}
        </div>
      )}

      {order.status === 'completed' && (
        <div className="kz-card p-5 border-ok">
          <h2 className="font-display text-xl font-bold mb-1 text-ok">
            Payment successful
          </h2>
          <p className="text-sm text-mute">
            This artwork has been paid for and marked as sold. The artist's
            earnings will be settled to their mobile money.
          </p>
        </div>
      )}

      {order.status === 'failed' && (
        <div className="kz-card p-5 border-bad">
          <h2 className="font-display text-xl font-bold mb-1 text-bad">
            Payment failed
          </h2>
          <p className="text-sm text-mute">
            {order.paymentDetails?.reason || 'The mobile money charge was rejected.'}
          </p>
        </div>
      )}

      {order.status === 'cancelled' && (
        <div className="kz-card p-5">
          <h2 className="font-display text-xl font-bold mb-1 text-mute">
            Order cancelled
          </h2>
          <p className="text-sm text-mute">
            This order was cancelled. The artwork is still available.
          </p>
        </div>
      )}
    </div>
  );
}
