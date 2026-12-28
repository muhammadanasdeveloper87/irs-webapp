'use client';

import React, { useState } from 'react';
import { FiCheck, FiCopy, FiFileText, FiHome, FiArrowRight } from 'react-icons/fi';
import Card from '@/client-portal/components/card/Card';
import ActionButton from '@/client-portal/components/actionButton';

export interface SubmittedLeak {
  reference: string;
  building: string;
  section: string;
  submittedAt: string;
}

interface LeakReportedProps {
  leak: SubmittedLeak;
  onReportAnother: () => void;
  onViewHistory: () => void;
}

export default function LeakReported({ leak, onReportAnother, onViewHistory }: LeakReportedProps) {
  const [copied, setCopied] = useState(false);
  const submittedAt = new Date(leak.submittedAt);
  const dateLabel = Number.isNaN(submittedAt.getTime())
    ? 'Just now'
    : new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(submittedAt);

  const copyReference = async () => {
    try {
      await navigator.clipboard.writeText(leak.reference);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-2xl items-center justify-center px-1 py-8 antialiased">
      <Card className="w-full !rounded-3xl !border-0 !bg-white !p-6 !shadow-[0_8px_28px_rgba(30,60,100,0.08)] sm:!p-9">
        <div className="mx-auto grid size-16 place-items-center rounded-full bg-emerald-50 text-emerald-600"><FiCheck className="size-8" /></div>
        <h1 className="mt-5 text-center text-2xl font-extrabold text-[#12202b] sm:text-3xl">Your leak has been reported</h1>
        <p className="mx-auto mt-2 max-w-md text-center text-sm leading-6 text-[#6b7a8a]">The IRS team has received your report. Keep this reference number for your records.</p>

        <div className="mt-7 rounded-2xl border border-sky-100 bg-sky-50 p-5 text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-sky-700">Report reference</p>
          <p className="mt-2 text-3xl font-extrabold tracking-tight text-[#12202b]">{leak.reference}</p>
          <button type="button" onClick={() => void copyReference()} className="mt-3 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-sky-700 shadow-sm hover:bg-sky-50"><FiCopy />{copied ? 'Copied' : 'Copy reference'}</button>
        </div>

        <dl className="mt-6 space-y-3 rounded-2xl bg-[#f7f9fb] p-4">
          <div className="flex items-center gap-3"><FiHome className="size-4 shrink-0 text-slate-400" /><dt className="text-xs text-slate-500">Building</dt><dd className="ml-auto text-right text-sm font-bold text-slate-800">{leak.building}</dd></div>
          <div className="flex items-center gap-3"><FiFileText className="size-4 shrink-0 text-slate-400" /><dt className="text-xs text-slate-500">Roof section</dt><dd className="ml-auto text-right text-sm font-bold text-slate-800">{leak.section}</dd></div>
          <div className="flex items-center gap-3"><FiCheck className="size-4 shrink-0 text-slate-400" /><dt className="text-xs text-slate-500">Submitted</dt><dd className="ml-auto text-right text-sm font-bold text-slate-800">{dateLabel}</dd></div>
        </dl>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <ActionButton type="button" onClick={onViewHistory} label={<span className="inline-flex items-center justify-center gap-2">View history <FiArrowRight /></span>} className="!h-12 !flex-1 !justify-center !rounded-full !bg-[#007cba] !text-sm !font-bold !text-white hover:!bg-[#006aa0]" />
          <ActionButton type="button" onClick={onReportAnother} label="Report another leak" variant="secondary" className="!h-12 !flex-1 !justify-center !rounded-full !text-sm !font-bold" />
        </div>
        <p className="mt-4 text-center text-[11px] leading-5 text-slate-400">No email is sent to the reporter. You can check updates in your History page.</p>
      </Card>
    </main>
  );
}
