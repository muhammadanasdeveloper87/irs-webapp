import React from 'react';
import Card from '@/client-portal/components/card/Card';
import type { ClientLeakRecord } from '@/services/client-portal.service';

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export default function LeakDetailsCard({
  leak,
}: {
  leak: ClientLeakRecord;
}) {
  const rows: [string, string][] = [
    ['Building', leak.building?.name || 'Not recorded'],
    ['Section', leak.section?.name || 'Not recorded'],
    ['Reference', leak.reference],
    ['Reported by', leak.reporter.name || 'Not recorded'],
    ['Team', leak.crewLabel],
    ['Severity', leak.severity || 'Not recorded'],
    ['Updated', formatDate(leak.updatedAt)],
  ];

  return (
    <Card className="px-4 pb-[17px] pt-5 sm:px-6 sm:pt-6">
      <h2 className="text-base font-extrabold leading-[22px] text-[#12202b]">
        Details
      </h2>
      <dl className="mt-[5px]">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="grid min-h-[30px] grid-cols-[minmax(0,120px)_minmax(0,1fr)] items-center gap-x-2 py-[5px] text-[13px] leading-5 sm:grid-cols-[minmax(0,146px)_minmax(0,1fr)] lg:gap-x-0"
          >
            <dt className="text-[#6b7a8a]">{label}</dt>
            <dd className="break-words font-bold text-[#12202b]">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
