// format.ts - shared formatting helpers
import type { Artwork } from '../types';

export function formatRWF(n: number | string | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '—';
  const v = Math.round(Number(n));
  return `${v.toLocaleString('en-US')} RWF`;
}

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso).getTime();
  if (Number.isNaN(d)) return '';
  const diff = (Date.now() - d) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return new Date(iso).toLocaleDateString();
}

/** Artist id and public name, whichever shape the artwork's artist comes in. */
export function artistOf(art: Pick<Artwork, 'artistId' | 'artistName'>): { id: string; name: string } {
  const a = art.artistId;
  if (a && typeof a === 'object') {
    const id = (a as { _id?: string })._id || a.id || '';
    return { id, name: art.artistName || a.displayName || a.username || '' };
  }
  return { id: a || '', name: art.artistName || '' };
}

/** A Rwandan mobile number without spaces, or '' when it is not one. */
export function cleanRwandaPhone(value: string): string {
  const digits = value.replace(/[\s-]/g, '');
  return /^(\+?250|0)7[2389]\d{7}$/.test(digits) ? digits : '';
}
