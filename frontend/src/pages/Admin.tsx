// Admin.tsx - stats dashboard + user role management
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Palette, BarChart3, TrendingUp, ShoppingBag, Wallet } from 'lucide-react';
import { getAdminStats, getAdminUsers, updateUserRole } from '../firebase-services';
import Spinner from '../components/Spinner';
import StatusPill from '../components/StatusPill';
import { formatRWF, timeAgo } from '../components/format';
import {
  type AdminRecentOrder,
  type AdminSeriesPoint,
  type AdminStats,
  type AdminUser,
  type Role,
} from '../types';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface ChartPoint {
  date: string;
  sales: number;
}

function orderRef(o: AdminRecentOrder): string {
  if (o.artwork && typeof o.artwork === 'object' && 'title' in o.artwork) {
    return o.artwork.title || '—';
  }
  return '—';
}

function buyerRef(o: AdminRecentOrder): string {
  if (o.buyer && typeof o.buyer === 'object' && 'username' in o.buyer) {
    return o.buyer.username || o.buyer.email || '—';
  }
  return '—';
}

function artistRef(o: AdminRecentOrder): string {
  if (o.artist && typeof o.artist === 'object' && 'username' in o.artist) {
    return o.artist.displayName || o.artist.username || '—';
  }
  return '—';
}

function KpiTile({
  label,
  value,
  icon,
  sub,
}: {
  label: string;
  value: string | number;
  icon?: React.ReactNode;
  sub?: string;
}): React.ReactElement {
  return (
    <div className="kz-kpi">
      <div className="flex items-center justify-between">
        <p className="kz-kpi-label">{label}</p>
        {icon && <span className="text-accent opacity-70">{icon}</span>}
      </div>
      <p className="kz-kpi-value">{value}</p>
      {sub && <p className="kz-kpi-sub">{sub}</p>}
    </div>
  );
}

export default function Admin(): React.ReactElement {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [err, setErr] = useState<string>('');
  const [updatingId, setUpdatingId] = useState<string>('');
  const [updateErr, setUpdateErr] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [statsRes, usersRes] = await Promise.all([
          getAdminStats(),
          getAdminUsers(),
        ]);
        if (cancelled) return;
        setStats(statsRes as unknown as AdminStats);
        setUsers((usersRes as unknown as AdminUser[]) || []);
      } catch {
        if (!cancelled) setErr('Could not load admin data');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function changeRole(u: AdminUser, role: Role): Promise<void> {
    if (!u._id) return;
    setUpdateErr('');
    setUpdatingId(u._id);
    try {
      await updateUserRole(u._id, role);
      setUsers((cur) =>
        cur.map((x) => (x._id === u._id ? { ...x, role } : x))
      );
    } catch (e2) {
      const error = e2 as { message?: string };
      setUpdateErr(error?.message || 'Role change failed');
    } finally {
      setUpdatingId('');
    }
  }

  if (loading) {
    return (
      <div className="p-10 flex justify-center">
        <Spinner size={20} />
      </div>
    );
  }
  if (err) return <div className="p-10 text-bad">{err}</div>;
  if (!stats) return <></>;

  const series: ChartPoint[] = (stats.series || []).map(
    (p: AdminSeriesPoint) => ({
      date: p.date,
      sales: p.sales || 0,
    })
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
            <div className="mt-4">
        <h1 className="kz-title">Admin</h1>
        <p className="kz-sub">Marketplace overview and user management.</p>
      </div>

      <div className="kz-kpi-grid">
        <KpiTile label="Users" value={stats.users} icon={<Users size={14} />} />
        <KpiTile label="Artists" value={stats.artists} icon={<Palette size={14} />} />
        <KpiTile label="Artworks" value={stats.artworks} icon={<BarChart3 size={14} />} />
        <KpiTile
          label="Total sales"
          value={formatRWF(stats.totalSales)}
          icon={<TrendingUp size={14} />}
        />
        <KpiTile
          label="Platform commission"
          value={formatRWF(stats.totalCommission)}
          icon={<Wallet size={14} />}
          sub="5% of every sale"
        />
        <KpiTile
          label="Orders completed"
          value={stats.totalCompleted}
          icon={<ShoppingBag size={14} />}
        />
      </div>

      <div className="kz-card p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-xl font-bold">Sales, last 7 days with orders</h2>
          <span className="text-xs text-mute">RWF</span>
        </div>
        <div className="w-full h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={series}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" fontSize={12} />
              <YAxis fontSize={12} tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`} />
              <Tooltip formatter={(v: number) => formatRWF(v)} />
              <Line
                type="monotone"
                dataKey="sales"
                stroke="rgb(var(--accent))"
                strokeWidth={2}
                dot={{ r: 3, fill: 'rgb(var(--accent))' }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="kz-card p-5">
        <h2 className="font-display text-xl font-bold mb-3">Recent orders</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-mute text-left">
              <tr>
                <th className="py-2 pr-4">Artwork</th>
                <th className="py-2 pr-4">Buyer</th>
                <th className="py-2 pr-4">Artist</th>
                <th className="py-2 pr-4 text-right">Amount</th>
                <th className="py-2 pr-4 text-right">Commission</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">When</th>
              </tr>
            </thead>
            <tbody>
              {(stats.recentOrders || []).map((o) => (
                <tr key={o.id} className="border-t border-line">
                  <td className="py-2 pr-4">{orderRef(o)}</td>
                  <td className="py-2 pr-4">{buyerRef(o)}</td>
                  <td className="py-2 pr-4">{artistRef(o)}</td>
                  <td className="py-2 pr-4 text-right text-accent">
                    {formatRWF(o.amount)}
                  </td>
                  <td className="py-2 pr-4 text-right">{formatRWF(o.commission)}</td>
                  <td className="py-2 pr-4">
                    <StatusPill s={o.status} />
                  </td>
                  <td className="py-2 text-xs text-mute">{timeAgo(o.createdAt)}</td>
                </tr>
              ))}
              {(!stats.recentOrders || stats.recentOrders.length === 0) && (
                <tr>
                  <td className="py-4 text-mute" colSpan={7}>
                    No orders yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="kz-card p-5">
        <h2 className="font-display text-xl font-bold mb-3">Users</h2>
        {updateErr && <p className="text-sm text-bad mb-2">{updateErr}</p>}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-mute text-left">
              <tr>
                <th className="py-2 pr-4">Username</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2">Change</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u._id} className="border-t border-line">
                  <td className="py-2 pr-4">{u.username}</td>
                  <td className="py-2 pr-4 text-mute">{u.email}</td>
                  <td className="py-2 pr-4">
                    <span className="kz-pill">{u.role}</span>
                  </td>
                  <td className="py-2">
                    <select
                      className="kz-input py-1 text-xs w-auto"
                      value={u.role}
                      disabled={updatingId === u._id}
                      onChange={(e) => changeRole(u, e.target.value as Role)}
                    >
                      <option value="user">User</option>
                      <option value="artist">Artist</option>
                      <option value="admin">Admin</option>
                    </select>
                    {updatingId === u._id && (
                      <span className="ml-2 inline-block align-middle">
                        <Spinner size={12} />
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr>
                  <td className="py-4 text-mute" colSpan={4}>
                    No users.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
