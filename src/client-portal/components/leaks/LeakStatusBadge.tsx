import React from 'react';
import type { ClientLeakStatus } from '@/services/client-portal.service';

const TONES: Record<ClientLeakStatus, string> = {
  New: 'bg-[#e3f4fd] text-[#0b86c9]',
  'In Progress': 'bg-[#fdf0d5] text-[#a86800]',
  'Needs Approval': 'bg-[#f3eafd] text-[#7542a8]',
  Completed: 'bg-[#dcf6e8] text-[#13854f]',
};

export default function LeakStatusBadge({
  status,
  size = 'sm',
}: {
  status: ClientLeakStatus;
  size?: 'sm' | 'lg';
}) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2.5 font-bold ${
        size === 'lg' ? 'text-[13px] leading-6' : 'text-[11px] leading-[22px]'
      } ${TONES[status]}`}
    >
      {status}
    </span>
  );
}
