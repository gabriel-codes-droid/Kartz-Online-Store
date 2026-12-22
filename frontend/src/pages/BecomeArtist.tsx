// BecomeArtist - upgrade a regular user to artist and save where their
// earnings go. Required before you can upload or sell.
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sparkles, ShieldCheck, Wallet, Phone, User as UserIcon, FileText } from 'lucide-react';
import { useAuth } from '../auth-firebase';
import AuthSide from '../components/AuthSide';
import { cleanRwandaPhone } from '../components/format';
import Spinner from '../components/Spinner';
import type { MobileProvider } from '../types';

const PROVIDER_INFO: Record<'MMT' | 'AIR', { label: string; sub: string; prefix: string }> = {
  MMT: { label: 'MTN MoMo', sub: 'Mobile money Rwanda', prefix: '078 / 079' },
  AIR: { label: 'Airtel Money', sub: 'Airtel Rwanda', prefix: '072 / 073' },
};

export default function BecomeArtist(): React.ReactElement {
  const { user, upgradeToArtist, refresh } = useAuth();
  const nav = useNavigate();

  const [displayName, setDisplayName] = useState<string>(
    user?.displayName || user?.username || ''
  );
  const [phone, setPhone] = useState<string>(user?.phone || '');
  const initialProvider: 'MMT' | 'AIR' =
    user?.mobileProvider === 'AIR' ? 'AIR' : 'MMT';
  const [mobileProvider, setMobileProvider] = useState<'MMT' | 'AIR'>(initialProvider);
  const [bio, setBio] = useState<string>(user?.bio || '');
  const [err, setErr] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);

  async function submit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setErr('');
    if (!displayName.trim() || !phone.trim()) {
      setErr('Display name and phone are required');
      return;
    }
    if (displayName.trim().length < 2) {
      setErr('Display name needs at least 2 characters');
      return;
    }
    const cleanPhone = cleanRwandaPhone(phone);
    if (!cleanPhone) {
      setErr('Enter a Rwandan mobile number, like 0788 123 456');
      return;
    }
    setLoading(true);
    try {
      await upgradeToArtist({
        displayName: displayName.trim(),
        phone: cleanPhone,
        mobileProvider,
        bio: bio.trim(),
      });
      await refresh();
      nav('/upload', { replace: true });
    } catch {
      setErr('We could not save your details. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="kz-auth-shell">
      <AuthSide
        title="Sell your art. Keep 95%."
        text="List your work on Kartz and set your own prices in RWF."
        points={[
          'List as many artworks as you want',
          'Get paid by MTN MoMo or Airtel Money',
          'Follow every order from your sales page',
        ]}
      />

      {/* Form side */}
      <div className="kz-auth-form-wrap">
        <div className="w-full max-w-lg">
                    <h1 className="kz-title mt-4">Become an artist</h1>
          <p className="kz-sub mb-6">
            Tell buyers who you are and where to send your earnings. You can start uploading straight after.
          </p>

          <form onSubmit={submit} className="space-y-4" noValidate>
            {err && (
              <div className="kz-error-banner" role="alert">
                <strong className="font-semibold">Not saved:</strong> {err}
              </div>
            )}

            <div>
              <label className="kz-label" htmlFor="ba-display">Display name</label>
              <div className="relative">
                <UserIcon
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-mute pointer-events-none"
                />
                <input
                  id="ba-display"
                  className="kz-input pl-9"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required
                  minLength={2}
                  maxLength={60}
                  placeholder="e.g. Gabriel's Studio"
                />
              </div>
              <p className="text-xs text-mute mt-1">Shown next to your artworks</p>
            </div>

            <div>
              <label className="kz-label" htmlFor="ba-phone">Mobile money number</label>
              <div className="relative">
                <Phone
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-mute pointer-events-none"
                />
                <input
                  id="ba-phone"
                  className="kz-input pl-9"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                  placeholder="0788 123 456"
                />
              </div>
            </div>

            <div>
              <label className="kz-label">Provider</label>
              <div className="grid grid-cols-2 gap-2">
                {(['MMT', 'AIR'] as const).map((p) => {
                  const info = PROVIDER_INFO[p];
                  const active = mobileProvider === p;
                  return (
                    <button
                      type="button"
                      key={p}
                      onClick={() => setMobileProvider(p)}
                      className={`text-left p-3 rounded-md border transition ${
                        active
                          ? 'border-ink ring-1 ring-ink bg-panel'
                          : 'border-line bg-panel hover:border-accent/40'
                      }`}
                    >
                      <p className="text-sm font-semibold text-ink">{info.label}</p>
                      <p className="text-xs text-mute">{info.sub}</p>
                      <p className="text-[10px] text-mute mt-1">{info.prefix}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="kz-label" htmlFor="ba-bio">
                Short bio <span className="text-mute">(optional)</span>
              </label>
              <div className="relative">
                <FileText
                  size={16}
                  className="absolute left-3 top-3 text-mute pointer-events-none"
                />
                <textarea
                  id="ba-bio"
                  className="kz-input pl-9 min-h-[100px]"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  maxLength={500}
                  placeholder="What kind of art do you make?"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="kz-btn w-full justify-center mt-2"
            >
              {loading ? <Spinner size={16} /> : 'Continue'}
            </button>

            <p className="text-xs text-mute">
              Your number stays private. It is where your earnings go, so check it is right.
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
