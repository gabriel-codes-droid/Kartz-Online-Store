// Upload.tsx - artist/admin uploads an image, then creates an Artwork.
// Drag/drop OR file input. 8MB limit.
import React, { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UploadCloud, Image as ImageIcon, Check } from 'lucide-react';
import { track } from '../analytics';
import { createArtwork } from '../firebase-services';
import { preparePhoto } from '../image';
import Spinner from '../components/Spinner';
import { CATEGORIES, type ArtCategory } from '../types';

const MAX_BYTES = 8 * 1024 * 1024; // 8MB
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

type Step = 'pick' | 'uploading' | 'creating' | 'done';

export default function Upload(): React.ReactElement {
  const nav = useNavigate();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>('');
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [price, setPrice] = useState<string>('');
  const [category, setCategory] = useState<ArtCategory>('painting');
  const [dragging, setDragging] = useState<boolean>(false);
  const [err, setErr] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);
  const [step, setStep] = useState<Step>('pick');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function pickFile(f: File | null | undefined): void {
    setErr('');
    if (!f) return;
    if (!ALLOWED.includes(f.type)) {
      setErr('Only jpg, png, webp or gif allowed');
      return;
    }
    if (f.size > MAX_BYTES) {
      setErr('Image is over the 8MB limit');
      return;
    }
    setFile(f);
    const reader = new FileReader();
    reader.onload = () => setPreview(String(reader.result || ''));
    reader.readAsDataURL(f);
  }

  function onDrop(e: React.DragEvent<HTMLDivElement>): void {
    e.preventDefault();
    setDragging(false);
    pickFile(e.dataTransfer.files?.[0]);
  }

  async function submit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setErr('');
    if (!file) {
      setErr('Pick an image first');
      return;
    }
    if (!title.trim()) {
      setErr('Title is required');
      return;
    }
    const priceNum = Number(price);
    if (!Number.isFinite(priceNum) || priceNum < 1) {
      setErr('Price must be a positive number (RWF)');
      return;
    }
    setBusy(true);
    try {
      setStep('uploading');
      const photo = await preparePhoto(file);
      setStep('creating');
      const artwork = await createArtwork({
        title: title.trim(),
        description: description.trim(),
        price: Math.round(priceNum),
        category,
        photo,
      });
      setStep('done');
      track('artwork_published', { item_category: category });
      nav(`/art/${artwork._id}`, { replace: true });
    } catch (e2) {
      const error = e2 as { message?: string };
      setErr(error?.message || 'Upload failed');
      setStep('pick');
    } finally {
      setBusy(false);
    }
  }

  const stepIdx: Record<Step, number> = { pick: 0, uploading: 1, creating: 2, done: 3 };
  const currentIdx = stepIdx[step];

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <h1 className="kz-title mt-4">Upload artwork</h1>
      <p className="kz-sub mb-6">
        Add a clear photo of the piece, then tell buyers what it is and what it costs.
      </p>

      {/* stepper */}
      <div className="flex items-center gap-2 mb-6">
        {['Pick image', 'Preparing', 'Publishing', 'Done'].map((label, i) => {
          const status: 'done' | 'active' | 'idle' =
            i < currentIdx ? 'done' : i === currentIdx ? 'active' : 'idle';
          return (
            <React.Fragment key={label}>
              <div className="flex items-center gap-1.5">
                <div
                  className={`kz-step-dot ${status === 'done' ? 'is-done' : ''} ${status === 'active' ? 'is-active' : ''}`}
                />
                <span
                  className={`text-xs capitalize ${
                    status === 'idle' ? 'text-mute' : 'text-ink'
                  }`}
                >
                  {label}
                </span>
              </div>
              {i < 3 && <div className="flex-1 h-px bg-line" />}
            </React.Fragment>
          );
        })}
      </div>

      <form onSubmit={submit} className="space-y-5">
        {/* dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`kz-card p-6 cursor-pointer text-center transition ${
            dragging
              ? 'border-accent'
              : 'hover:border-accent/40'
          }`}
        >
          {preview ? (
            <div className="space-y-2">
              <img
                src={preview}
                alt="preview"
                className="max-h-72 mx-auto rounded-md border border-line"
              />
              <p className="text-xs text-mute">
                {file?.name}, {Math.round((file?.size || 0) / 1024)} KB. Click or drop to replace
              </p>
            </div>
          ) : (
            <div className="py-10 text-mute">
              <UploadCloud size={36} className="mx-auto text-accent mb-2" />
              <p className="font-bold tabular-nums text-xl font-bold">Drop image here</p>
              <p className="text-sm">Or click to choose a file</p>
              <p className="text-xs mt-2">JPG, PNG, WebP or GIF, up to 8 MB</p>
            </div>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => pickFile(e.target.files?.[0])}
          />
        </div>

        <div className="kz-card p-5 space-y-3">
          <div>
            <label className="kz-label" htmlFor="up-title">Title</label>
            <input
              id="up-title"
              className="kz-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              maxLength={120}
              placeholder="e.g. Kigali Skyline at Dusk"
            />
          </div>
          <div>
            <label className="kz-label" htmlFor="up-desc">Description</label>
            <textarea
              id="up-desc"
              className="kz-input min-h-[100px]"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={4000}
              placeholder="Medium, size, story behind the piece…"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="kz-label" htmlFor="up-price">Price (RWF)</label>
              <input
                id="up-price"
                className="kz-input"
                type="number"
                min={1}
                step={1}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
                placeholder="e.g. 25000"
              />
            </div>
            <div>
              <label className="kz-label" htmlFor="up-cat">Category</label>
              <select
                id="up-cat"
                className="kz-input capitalize"
                value={category}
                onChange={(e) => setCategory(e.target.value as ArtCategory)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {err && <p className="text-sm text-bad">{err}</p>}

        <button type="submit" disabled={busy} className="kz-btn w-full justify-center text-base py-3">
          {step === 'uploading' && (
            <>
              <Spinner size={16} /> Uploading image…
            </>
          )}
          {step === 'creating' && (
            <>
              <Spinner size={16} /> Creating artwork…
            </>
          )}
          {step === 'pick' && (
            <>
              <ImageIcon size={16} /> Publish artwork
            </>
          )}
          {step === 'done' && (
            <>
              <Check size={16} /> Done, opening it now…
            </>
          )}
        </button>
      </form>
    </div>
  );
}
