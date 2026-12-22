// Working.tsx - three diamonds that light up in turn while a form is sending
import React from 'react';

export default function Working({ label }: { label: string }): React.ReactElement {
  return (
    <span className="inline-flex items-center gap-3" role="status">
      <span className="kz-working" aria-hidden="true"><i /><i /><i /></span>
      {label}
    </span>
  );
}
