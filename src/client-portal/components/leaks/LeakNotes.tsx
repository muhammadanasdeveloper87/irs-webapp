import React from 'react';
import Card from '@/client-portal/components/card/Card';
import LeakStatusBadge from './LeakStatusBadge';
import type { ClientLeakStatus } from '@/services/client-portal.service';

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export default function LeakNotes({
  status,
  reportedAt,
  updatedAt,
  completedAt,
}: {
  status: ClientLeakStatus;
  reportedAt: string;
  updatedAt: string;
  completedAt: string | null;
}) {
  return (
    <Card className="p-4 sm:p-6">
      <h2 className="text-base font-extrabold leading-[22px] text-[#12202b]">
        Progress summary
      </h2>

      <ol className="mt-4 space-y-4">
        <li className="flex gap-3">
          <span className="mt-1 size-3 shrink-0 rounded-full bg-[#0e90d2]" />
          <div>
            <p className="text-sm font-bold text-[#12202b]">
              Report received
            </p>
            <p className="mt-1 text-xs text-[#6b7a8a]">
              {formatDateTime(reportedAt)}
            </p>
          </div>
        </li>

        <li className="flex gap-3">
          <span className="mt-1 size-3 shrink-0 rounded-full bg-[#f5a623]" />
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#12202b]">
              Current status
            </p>
            <div className="mt-1">
              <LeakStatusBadge status={status} />
            </div>
            <p className="mt-1 text-xs text-[#6b7a8a]">
              Record last updated {formatDateTime(updatedAt)}
            </p>
          </div>
        </li>

        {completedAt && (
          <li className="flex gap-3">
            <span className="mt-1 size-3 shrink-0 rounded-full bg-[#22b56c]" />
            <div>
              <p className="text-sm font-bold text-[#12202b]">
                Completed
              </p>
              <p className="mt-1 text-xs text-[#6b7a8a]">
                {formatDateTime(completedAt)}
              </p>
            </div>
          </li>
        )}
      </ol>

      <p className="mt-5 border-t border-[#e6eef3] pt-3 text-xs leading-5 text-[#7b8995]">
        This summary shows report and status dates. Internal team diary entries and private work notes are not displayed in the Client Portal.
      </p>
    </Card>
  );
}
