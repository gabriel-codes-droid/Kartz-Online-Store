import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { getNotifications, markNotificationsRead } from '../firebase-services';
import { timeAgo } from './format';
import type { Notification } from '../types';

// The text is written here, not stored, so nobody can send made-up messages.
function describe(n: Notification): { title: string; message: string } {
  const piece = n.artworkTitle || 'your artwork';
  switch (n.type) {
    case 'new_order':
      return { title: 'New order', message: `Someone wants to buy ${piece}. Contact them to arrange payment.` };
    case 'order_paid':
      return { title: 'Payment confirmed', message: `The artist received your payment for ${piece}.` };
    case 'order_cancelled':
      return { title: 'Order cancelled', message: `The order for ${piece} was cancelled.` };
    default:
      return { title: n.title || 'Kartz', message: n.message || '' };
  }
}

// NotificationBell: recent order updates with an unread count.
export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);
  const loadedOnce = useRef(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    getNotifications()
      .then((data) => { if (!cancelled) setItems(data); })
      .catch(() => setItems([]))
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [open]);

  useEffect(() => {
    if (loadedOnce.current) return;
    loadedOnce.current = true;
    getNotifications().then((data) => setItems(data)).catch(() => setItems([]));
  }, []);

  const unread = items.filter((n) => !n.read).length;
  const toggle = () => setOpen((v) => !v);

  return (
    <div className="relative">
      <button
        onClick={toggle}
        className="kz-btn-ghost text-sm !p-2 relative"
        aria-label="Notifications"
        title="Notifications"
      >
        <Bell size={18} />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 flex items-center justify-center min-w-[18px] h-4 px-1 text-[10px] font-bold bg-accent text-on-accent">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-[40]" onClick={toggle} />
          <div className="fixed inset-x-4 top-16 sm:absolute sm:inset-x-auto sm:top-full sm:right-0 z-[41] sm:w-80 sm:mt-2 bg-paper border border-ink max-h-[420px] flex flex-col">
            <div className="p-3 border-b border-line flex items-center justify-between">
              <span className="font-semibold text-ink">Notifications</span>
              {unread > 0 && (
                <button
                  onClick={async () => {
                    try {
                      await markNotificationsRead(items.filter((n) => !n.read).map((n) => n._id));
                      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
                    } catch {
                      // stays unread, so it can be tried again
                    }
                  }}
                  className="text-xs text-mute hover:text-ink"
                >
                  Mark all read
                </button>
              )}
            </div>
            <div className="overflow-y-auto flex-1">
              {loading && items.length === 0 ? (
                <div className="p-4 text-sm text-mute">Loading...</div>
              ) : items.length === 0 ? (
                <div className="p-4 text-sm text-mute">No notifications yet.</div>
              ) : (
                <ul>
                  {items.map((n) => {
                    const { title, message } = describe(n);
                    const text = (
                      <>
                        <p className="text-sm font-medium text-ink">{title}</p>
                        <p className="text-xs text-mute">{message}</p>
                        <p className="text-[10px] text-mute mt-0.5">{timeAgo(n.createdAt)}</p>
                      </>
                    );
                    return (
                      <li
                        key={n._id}
                        className={`border-b border-line last:border-0 ${n.read ? '' : 'border-l-4 border-l-accent'}`}
                      >
                        {n.orderId ? (
                          <Link
                            to={`/order/${n.orderId}`}
                            className="block p-3 hover:bg-panel"
                            onClick={() => {
                              setOpen(false);
                              if (n.read) return;
                              setItems((prev) => prev.map((x) => (x._id === n._id ? { ...x, read: true } : x)));
                              markNotificationsRead([n._id]).catch(() => undefined);
                            }}
                          >
                            {text}
                          </Link>
                        ) : (
                          <div className="p-3">{text}</div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
