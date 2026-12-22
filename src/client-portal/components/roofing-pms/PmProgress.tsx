import React from 'react';
import Card from '@/client-portal/components/card/Card';
import LeakStatusBadge from '@/client-portal/components/leaks/LeakStatusBadge';
import type { ClientRoofingPmRecord } from '@/services/client-portal.service';

function formatDate(value: string | null): string {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not recorded';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function isDone(index: number, status: ClientRoofingPmRecord['status']): boolean {
  if (status === 'Completed') return true;
  if (index === 0) return true;
  if (status === 'Needs Approval') return index < 2;
  return false;
}

function isCurrent(index: number, status: ClientRoofingPmRecord['status']): boolean {
  if (status === 'New') return index === 1;
  if (status === 'In Progress') return index === 1;
  if (status === 'Needs Approval') return index === 2;
  return false;
}

export default function PmProgress({
  pm,
}: {
  pm: ClientRoofingPmRecord;
}) {
  const steps = [
    { title: 'Inspection created', detail: formatDate(pm.reportedAt) },
    { title: 'Inspection in progress', detail: pm.status === 'New' ? 'Awaiting progress update' : pm.status === 'In Progress' ? 'Current stage' : 'Progress stage passed' },
    { title: 'Needs approval', detail: pm.status === 'Needs Approval' ? 'Current stage' : 'No approval timestamp recorded' },
    { title: 'Inspection completed', detail: formatDate(pm.completedAt) },
  ];

  return (
    <Card className="p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-extrabold leading-[22px] text-[#12202b]">
          Inspection status
        </h2>
        <LeakStatusBadge status={pm.status} />
      </div>

      <ol className="mt-4 space-y-4">
        {steps.map((step, index) => {
          const done = isDone(index, pm.status);
          const current = isCurrent(index, pm.status);

          return (
            <li key={step.title} className="flex items-start gap-3">
              <span
                aria-hidden
                className={`mt-1 size-3 shrink-0 rounded-full ${
                  done ? 'bg-[#22b56c]' : current ? 'bg-[#f5b642]' : 'bg-[#d7e0e7]'
                }`}
              />
              <div className="min-w-0">
                <p className="text-[13px] font-bold leading-[18px] text-[#12202b]">
                  {step.title}
                </p>
                <p className="text-xs leading-4 text-[#6b7a8a]">
                  {step.detail}
                </p>
              </div>
            </li>
          );
        })}
      </ol>

      <p className="mt-5 border-t border-[#e6eef3] pt-3 text-xs leading-5 text-[#7b8995]">
        Status dates are shown only where the job record stores them. Internal team diary entries are not displayed in the Client Portal.
      </p>
    </Card>
  );
}
