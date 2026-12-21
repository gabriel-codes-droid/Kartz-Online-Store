// StatusPill.tsx - order status label shared by orders, sales and admin
import React from 'react';
import type { OrderStatus } from '../types';

const STYLE: Record<OrderStatus, string> = {
  pending_payment: 'border-ink text-ink',
  paid: 'border-ok text-ok',
  completed: 'border-ok text-ok',
  failed: 'border-bad text-bad',
  cancelled: 'border-line text-mute',
};

const LABEL: Record<OrderStatus, string> = {
  pending_payment: 'Awaiting payment',
  paid: 'Paid',
  completed: 'Completed',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

export default function StatusPill({ s }: { s: OrderStatus }): React.ReactElement {
  return (
    <span className={`inline-flex items-center whitespace-nowrap px-2 py-0.5 text-xs font-semibold border ${STYLE[s]}`}>
      {LABEL[s]}
    </span>
  );
}
