// EarningsBar.tsx - drag a price and see what the artist takes home
import React, { useState } from 'react';
import { formatRWF } from './format';

export default function EarningsBar(): React.ReactElement {
  const [price, setPrice] = useState<number>(100000);
  const fee = Math.round(price * 0.05);

  return (
    <>
      <p className="kz-sub max-w-xl">
        <label htmlFor="earn-price">Drag to set a price and see where the money goes.</label>
      </p>
      <div className="mt-6 flex items-center gap-5 max-w-xl">
        <input
          id="earn-price"
          type="range"
          className="kz-range flex-1 min-w-0"
          min={5000}
          max={500000}
          step={5000}
          value={price}
          aria-valuetext={formatRWF(price)}
          onChange={(e) => setPrice(Number(e.target.value))}
        />
        <output htmlFor="earn-price" className="w-32 text-right font-semibold tabular-nums">{formatRWF(price)}</output>
      </div>
      <div className="kz-wipe mt-6 flex h-24 sm:h-28">
        <div className="flex-1 bg-ink text-paper p-4 flex flex-col justify-end">
          <span className="font-display text-2xl sm:text-4xl font-extrabold tabular-nums">{formatRWF(price - fee)}</span>
          <span className="text-sm">to the artist</span>
        </div>
        <div className="w-[5%] bg-accent" aria-hidden="true" />
      </div>
      <p className="mt-2 text-sm text-right">
        <strong className="tabular-nums">{formatRWF(fee)}</strong> to run Kartz
      </p>
    </>
  );
}
