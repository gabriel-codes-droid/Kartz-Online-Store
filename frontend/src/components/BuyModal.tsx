// BuyModal - collects the buyer's contact details and sends the artist an order.
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import { createOrder } from '../firebase-services';
import { useAuth } from '../auth-firebase';
import Spinner from './Spinner';
import { artistOf, cleanRwandaPhone, formatRWF } from './format';
import type { Artwork } from '../types';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface BuyModalProps {
  art: Artwork;
  onClose: () => void;
}

export default function BuyModal({ art, onClose }: BuyModalProps): React.ReactElement {
  const { user } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState<string>(user?.email || '');
  const [phone, setPhone] = useState<string>(user?.phone || '');
  const [err, setErr] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function submit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setErr('');
    if (!EMAIL_RE.test(email)) {
      setErr('Enter a valid email');
      return;
    }
    const cleanPhone = cleanRwandaPhone(phone);
    if (!cleanPhone) {
      setErr('Enter a Rwandan mobile number, like 0788 123 456');
      return;
    }
    setLoading(true);
    try {
      const order = await createOrder({
        artworkId: art._id || art.id || '',
        customerEmail: email.trim().toLowerCase(),
        customerPhone: cleanPhone,
      });
      onClose();
      nav(`/order/${order.id}`);
    } catch (e2) {
      const { code, message } = e2 as { code?: string; message?: string };
      setErr((!code && message) || 'Could not send your order. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="buy-title"
        className="kz-card w-full max-w-md p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between mb-3">
          <div>
            <h2 id="buy-title" className="font-display text-xl font-extrabold">Order this piece</h2>
            <p className="text-xs text-mute">
              {art.title}, {formatRWF(art.price)}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-mute hover:text-ink"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>
        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className="kz-label" htmlFor="buy-email">Your email</label>
            <input
              id="buy-email"
              className="kz-input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="kz-label" htmlFor="buy-phone">Phone number (MTN or Airtel Rwanda)</label>
            <input
              id="buy-phone"
              className="kz-input"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              placeholder="0788 123 456"
            />
            <p className="text-xs text-mute mt-1">
              Nothing is charged now. {artistOf(art).name || 'The artist'} gets your number and email
              to arrange mobile money payment and delivery with you.
            </p>
          </div>
          {err && <p className="text-sm text-bad">{err}</p>}
          <div className="flex items-center gap-2 pt-1">
            <button type="submit" disabled={loading} className="kz-btn flex-1">
              {loading ? <Spinner size={16} /> : 'Send order'}
            </button>
            <button type="button" onClick={onClose} className="kz-btn-ghost">
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
