import { useEffect, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import { fetchNotifications, markAllRead, markNotificationRead } from '../api';
import type { Notification } from '../types';

// NotificationBell — dropdown that lists recent notifications from
// GET /api/notifications (backend model: Notification). Supports an
// unread count badge, per-item "mark read", and a global "Mark all read".
export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);
  const loadedOnce = useRef(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    fetchNotifications()
      .then((data) => { if (!cancelled) setItems(data); })
      .catch(() => setItems([]))
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [open]);

  useEffect(() => {
    if (loadedOnce.current) return;
    loadedOnce.current = true;
    fetchNotifications().then((data) => setItems(data)).catch(() => setItems([]));
  }, []);

  const unread = items.filter((n) => !n.read).length;
  const toggle = () => setOpen((v) => !v);

  return (
    <div className="relative">
      <button
        onClick={toggle}
        className="hidden sm:inline-flex kz-btn-ghost text-sm p-2 relative"
        aria-label="Notifications"
        title="Notifications"
      >
        <Bell size={18} />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 flex items-center justify-center min-w-[18px] h-4 px-1 rounded-full text-[10px] font-bold bg-kartz-amber text-kartz-bg">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-[40]" onClick={toggle} />
          <div className="absolute top-full right-0 z-[41] w-80 mt-2 origin-top-right bg-kartz-bg border border-kartz-line rounded-xl shadow-xl max-h-[420px] flex flex-col">
            <div className="p-3 border-b border-kartz-line flex items-center justify-between">
              <span className="font-semibold text-kartz-cream">Notifications</span>
              {unread > 0 && (
                <button
                  onClick={async () => {
                    await markAllRead();
                    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
                  }}
                  className="text-xs text-kartz-mute hover:text-kartz-cream"
                >
                  Mark all read
                </button>
              )}
            </div>
            <div className="overflow-y-auto flex-1">
              {loading && items.length === 0 ? (
                <div className="p-4 text-sm text-kartz-mute">Loading...</div>
              ) : items.length === 0 ? (
                <div className="p-4 text-sm text-kartz-mute">No notifications yet.</div>
              ) : (
                <ul>
                  {items.map((n) => (
                    <li
                      key={n._id}
                      className={`p-3 border-b border-kartz-line/50 last:border-0 ${n.read ? 'bg-kartz-bg' : 'bg-kartz-amber/10'}`}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-kartz-cream">{n.title}</p>
                        <p className="text-xs text-kartz-mute">{n.message}</p>
                        <p className="text-[10px] text-kartz-mute mt-0.5">
                          {new Date(n.createdAt).toLocaleString()}
                        </p>
                      </div>
                      {!n.read && (
                        <button
                          onClick={async () => {
                            await markNotificationRead(n._id);
                            setItems((prev) =>
                              prev.map((x) => (x._id === n._id ? { ...x, read: true } : x))
                            );
                          }}
                          className="ml-2 text-[10px] underline text-kartz-amber"
                        >
                          mark read
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
