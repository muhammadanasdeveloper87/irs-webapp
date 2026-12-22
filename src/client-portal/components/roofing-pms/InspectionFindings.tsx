import React from 'react';
import Card from '@/client-portal/components/card/Card';
import type { ClientRoofingPmRecord } from '@/services/client-portal.service';

const SECTIONS: Array<{
  title: string;
  key: keyof Pick<
    ClientRoofingPmRecord,
    | 'roofConditions'
    | 'flashingConditions'
    | 'wallConditions'
    | 'copingConditions'
    | 'drainConditions'
  >;
}> = [
  { title: 'Roof conditions', key: 'roofConditions' },
  { title: 'Flashing & seams', key: 'flashingConditions' },
  { title: 'Wall conditions', key: 'wallConditions' },
  { title: 'Coping conditions', key: 'copingConditions' },
  { title: 'Drain conditions', key: 'drainConditions' },
];

function humanize(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^./, (letter) => letter.toUpperCase());
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return 'Not recorded';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return 'No details recorded';
    return value.map((item) => formatValue(item)).join(', ');
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) return 'No details recorded';
    return entries
      .map(([key, entryValue]) => `${humanize(key)}: ${formatValue(entryValue)}`)
      .join(' · ');
  }
  return 'Not recorded';
}

export default function InspectionFindings({
  pm,
}: {
  pm: ClientRoofingPmRecord;
}) {
  const recordedCount = SECTIONS.filter(
    ({ key }) => pm[key] !== null && pm[key] !== undefined,
  ).length;

  return (
    <Card className="px-4 pb-2.5 pt-5 sm:px-6 sm:pt-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-extrabold leading-[23px] text-[#12202b]">
          Inspection findings
        </h2>
        <span className="whitespace-nowrap rounded-full bg-[#e5f5fc] px-2.5 text-xs font-bold leading-[23px] text-[#0b86c9]">
          {recordedCount} of {SECTIONS.length} categories recorded
        </span>
      </div>

      <ul className="divide-y divide-[#e2ecf2]">
        {SECTIONS.map(({ title, key }) => (
          <li key={key} className="flex flex-col gap-1 py-4 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
            <h3 className="shrink-0 text-sm font-bold leading-5 text-[#12202b]">
              {title}
            </h3>
            <p className="min-w-0 text-sm leading-5 text-[#647482] sm:text-right">
              {formatValue(pm[key])}
            </p>
          </li>
        ))}
      </ul>

      {pm.comments && (
        <div className="border-t border-[#e2ecf2] py-4">
          <h3 className="text-sm font-bold text-[#12202b]">Inspector comments</h3>
          <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[#647482]">
            {pm.comments}
          </p>
        </div>
      )}
    </Card>
  );
}
