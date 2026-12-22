import React from 'react';
import Card from '@/client-portal/components/card/Card';
import type { ClientLeakStatus } from '@/services/client-portal.service';

const STEPS = [
  'Reported',
  'In Progress',
  'Needs Approval',
  'Completed',
] as const;

type StepTone = { bar: string; text: string };
const DONE: StepTone = {
  bar: 'bg-[#22b56c]',
  text: 'text-[#22b56c]',
};
const CURRENT: StepTone = {
  bar: 'bg-[#ffd27a]',
  text: 'text-[#a86800]',
};
const PENDING: StepTone = {
  bar: 'bg-[#9aa7b1]',
  text: 'text-[#9aa7b1]',
};

function stepStyle(index: number, status: ClientLeakStatus): StepTone {
  if (status === 'Completed') return DONE;
  if (index === 0) return DONE;
  if (status === 'New') return PENDING;
  if (status === 'In Progress') {
    if (index === 1) return CURRENT;
    return PENDING;
  }
  if (status === 'Needs Approval') {
    if (index === 1) return DONE;
    if (index === 2) return CURRENT;
    return PENDING;
  }
  return PENDING;
}

export default function LeakProgress({
  status,
}: {
  status: ClientLeakStatus;
}) {
  return (
    <Card className="!rounded-2xl px-3 pb-6 pt-6 sm:px-5">
      <ol
        aria-label={`Leak progress: ${status}`}
        className="grid grid-cols-4 gap-2 sm:gap-3"
      >
        {STEPS.map((step, index) => {
          const style = stepStyle(index, status);
          return (
            <li key={step}>
              <div className={`h-1.5 rounded-full ${style.bar}`} />
              <p className={`mt-2 text-[10px] font-bold leading-4 sm:text-xs ${style.text}`}>
                {step}
              </p>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
