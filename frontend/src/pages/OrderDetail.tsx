// OrderDetail.tsx - one order, with the next step for its buyer or artist
import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth-firebase';
import { cancelOrder, getOrder, markOrderPaid } from '../firebase-services';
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
  const { user } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [busy, setBusy] = useState<boolean>(false);
  const [err, setErr] = useState<string>('');
  const [actionErr, setActionErr] = useState<string>('');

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

  async function act(change: (orderId: string) => Promise<void>, question: string): Promise<void> {
    if (!order || !window.confirm(question)) return;
    setBusy(true);
    setActionErr('');
    try {
      await change(order.id);
      setOrder(await getOrder(order.id));
    } catch {
      setActionErr('That did not go through. Refresh the page and try again.');
    } finally {
      setBusy(false);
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
  const selling = !!user && artist._id === user.id;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <Link
        to={selling ? '/sales' : '/orders'}
        className="kz-back"
      >
        <ArrowLeft size={16} /> {selling ? 'Your sales' : 'Your orders'}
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

      {order.status === 'pending_payment' && (
        <div className="kz-card p-5 border-ink">
          <h2 className="font-display text-xl font-bold mb-2">
            {selling ? 'Arrange payment with the buyer' : 'Waiting for the artist'}
          </h2>
          {selling ? (
            <p className="text-sm text-mute mb-4">
              Call <a className="kz-link text-ink" href={`tel:${order.customerPhone}`}>{order.customerPhone}</a> or
              email <a className="kz-link text-ink" href={`mailto:${order.customerEmail}`}>{order.customerEmail}</a> to
              agree on delivery and mobile money. Mark the order as paid once the money has reached you.
            </p>
          ) : (
            <p className="text-sm text-mute mb-4">
              {artist.displayName || 'The artist'} has your number, {order.customerPhone}, and will contact you.
              Agree on delivery before you send any money.
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            {selling && (
              <button
                onClick={() => act(markOrderPaid, 'Has the full payment reached you? The artwork will be marked as sold.')}
                disabled={busy}
                className="kz-btn"
              >
                {busy ? <Spinner size={16} /> : 'Mark as paid'}
              </button>
            )}
            <button onClick={() => act(cancelOrder, 'Cancel this order?')} disabled={busy} className="kz-btn-ghost">
              Cancel order
            </button>
          </div>
          {actionErr && <p className="text-sm text-bad mt-3" role="alert">{actionErr}</p>}
        </div>
      )}

      {(order.status === 'paid' || order.status === 'completed') && (
        <div className="kz-card p-5 border-ok">
          <h2 className="font-display text-xl font-bold mb-1 text-ok">Paid</h2>
          <p className="text-sm text-mute">
            {selling ? 'You confirmed the payment. The artwork is marked as sold.' : 'The artist confirmed your payment. The artwork is yours.'}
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
            This order was cancelled and nothing is owed.
          </p>
        </div>
      )}

      <div className="kz-card p-5">
        <h2 className="font-display text-xl font-bold mb-3">Price breakdown</h2>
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
    </div>
  );
}
