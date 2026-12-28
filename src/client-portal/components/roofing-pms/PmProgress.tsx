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

type StepTone = { bar: string; text: string };
const DONE: StepTone = { bar: 'bg-[#22b56c]', text: 'text-[#22b56c]' };
const CURRENT: StepTone = { bar: 'bg-[#ffd27a]', text: 'text-[#a86800]' };
const PENDING: StepTone = { bar: 'bg-[#9aa7b1]', text: 'text-[#9aa7b1]' };

function stepStyle(index: number, status: ClientRoofingPmRecord['status']): StepTone {
  if (status === 'Completed') return DONE;
  if (status === 'Reported') return index === 0 ? CURRENT : PENDING;
  return index === 0 ? DONE : index === 1 ? CURRENT : PENDING;
}

export default function PmProgress({
  pm,
}: {
  pm: ClientRoofingPmRecord;
}) {
  const steps = [
    { title: 'Reported', detail: formatDate(pm.reportedAt) },
    { title: 'In Progress', detail: pm.status === 'Reported' ? 'Awaiting progress update' : pm.status === 'In Progress' ? 'Current stage' : 'Progress stage passed' },
    { title: 'Completed', detail: formatDate(pm.completedAt) },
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
          const tone = stepStyle(index, pm.status);

          return (
            <li key={step.title} className="flex items-start gap-3">
              <span
                aria-hidden
                className={`mt-1 size-3 shrink-0 rounded-full ${tone.bar}`}
              />
              <div className="min-w-0">
                <p className={`text-[13px] font-bold leading-[18px] ${tone.text}`}>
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
