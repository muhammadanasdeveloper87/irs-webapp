import React from 'react';
import Card from '@/client-portal/components/card/Card';
import SafeImage from '@/client-portal/components/buildings/SafeImage';
import type { ClientLeakRecord } from '@/services/client-portal.service';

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

export default function LeakReportCard({
  leak,
}: {
  leak: ClientLeakRecord;
}) {
  const reporterName = leak.reporter.name || 'Reporter';
  const initials = reporterName
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <Card className="p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <span
          aria-hidden
          className="grid size-10 shrink-0 place-items-center rounded-full bg-[#1fb76a] text-sm font-bold text-white"
        >
          {initials}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-extrabold leading-5 text-[#12202b]">
            {reporterName}
          </h2>
          <p className="text-xs leading-4 text-[#6b7a8a]">
            {leak.reporter.role} · {formatDateTime(leak.reportedAt)}
          </p>
        </div>
        <span className="rounded-full bg-[#e5f5fc] px-2.5 text-[11px] font-bold leading-[22px] text-[#0b86c9]">
          Original report
        </span>
      </div>

      <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-[#3d4b57]">
        {leak.description || 'No description was added to the original report.'}
      </p>

      {leak.photos.length > 0 ? (
        <>
          <h3 className="mt-5 text-xs font-bold uppercase tracking-wide text-[#6b7a8a]">
            Report photos
          </h3>
          <ul className="mt-2.5 grid grid-cols-3 gap-2 sm:flex sm:gap-3">
            {leak.photos.map((photo, index) => (
              <li key={photo.id} className="min-w-0 sm:w-[150px]">
                <SafeImage
                  src={photo.url || ''}
                  alt={`Original report photo ${index + 1}: ${photo.filename}`}
                  className="h-[84px] !rounded-[14px] sm:h-[110px]"
                />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-4 text-xs text-[#6b7a8a]">
          No photos were attached to the original report.
        </p>
      )}
    </Card>
  );
}
