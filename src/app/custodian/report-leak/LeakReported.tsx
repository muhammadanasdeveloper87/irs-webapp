"use client";

import React, { useEffect, useRef, useState } from "react";
import { FiCheck } from "react-icons/fi";
import Card from "@/client-portal/components/card/Card";
import ActionButton from "@/client-portal/components/actionButton";
import type { SubmittedLeak }from "@/custodian-portal/data/leakReport";

const STEPS = [
  { tag: "Done", title: "Reported", style: "bg-[#dcf6e8] text-[#0f8a4c]" },
  { tag: "Next", title: "IRS reviews", style: "bg-[#f3f7fa] text-[#6b7a8a]" },
  { tag: "Soon", title: "Crew assigned", style: "bg-[#f3f7fa] text-[#6b7a8a]" },
];

// "!" makes these win over ActionButton's own default styles
const BUTTON_BASE =
  "!flex !h-[52px] !w-full !shrink-0 !cursor-pointer !items-center !justify-center !whitespace-nowrap !rounded-full !border !border-solid !bg-none !p-0 !text-[15px] !font-bold sm:!w-auto";
const PRIMARY_BUTTON = `${BUTTON_BASE} !border-[#007cba] !bg-[#007cba] !text-white !shadow-[0_6px_16px_rgba(0,124,186,0.22)] hover:!bg-[#006aa0] sm:!px-[22px]`;
const SECONDARY_BUTTON = `${BUTTON_BASE} !border-[#e3ebf2] !bg-white !text-[#12202b] !shadow-none hover:!bg-[#f3f7fa] sm:!px-[22px]`;

const formatSubmitted = (iso: string) => {
  const date = new Date(iso);
  const day = date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const time = date
    .toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
    .replace(/ /g, " ");
  return `${day} · ${time}`;
};

interface LeakReportedProps {
  leak: SubmittedLeak;
  onReportAnother: () => void;
  onViewHistory: () => void;
}

export default function LeakReported({
  leak,
  onReportAnother,
  onViewHistory,
}: LeakReportedProps) {
  const [copyLabel, setCopyLabel] = useState("Copy");
  const headingRef = useRef<HTMLHeadingElement>(null);

  // The form was long, so start at the top and announce the result
  useEffect(() => {
    window.scrollTo({ top: 0 });
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (copyLabel === "Copy") return;
    const timer = setTimeout(() => setCopyLabel("Copy"), 2000);
    return () => clearTimeout(timer);
  }, [copyLabel]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(leak.reference);
      setCopyLabel("Copied");
    } catch {
      setCopyLabel("Copy failed");
    }
  };

  const details = [
    { label: "Building", value: leak.building },
    { label: "Section", value: leak.section },
    { label: "Submitted", value: formatSubmitted(leak.submittedAt) },
  ];

  return (
    <div className="flex justify-center px-4 py-6 sm:px-6 lg:py-12 print:p-0">
      {/* Leaves the site header off the printed page */}
      <style>{"@media print { header { display: none !important; } }"}</style>

      <Card className="w-full max-w-[680px] !rounded-[28px] !border-0 !bg-white !p-5 text-center !shadow-[0_6px_20px_rgba(30,60,100,0.07)] sm:!p-10 print:!shadow-none [print-color-adjust:exact] [-webkit-print-color-adjust:exact]">
        <span className="mx-auto grid size-[72px] place-items-center rounded-full bg-[#e6f4fc] text-[#00629b]">
          <FiCheck className="size-11 stroke-[2.75]" aria-hidden />
        </span>

        <h1
          ref={headingRef}
          tabIndex={-1}
          className="mt-[22px] text-2xl font-extrabold leading-9 text-[#12202b] outline-none sm:text-[30px]"
        >
          Leak reported
        </h1>
        <p className="mt-[19px] text-[15px] font-medium leading-[22px] text-[#6b7a8a]">
          Your report has reached the IRS team queue.
        </p>

        {/* Reference number */}
        <div className="mt-[18px] flex flex-col items-center rounded-[20px] bg-[#e6f4fc] px-4 pb-[18px] pt-[17px]">
          <p className="text-xs font-bold leading-4 text-[#6b7a8a]">Reference number</p>
          <p className="mt-2 text-[34px] font-extrabold leading-[48px] text-[#00629b] sm:text-[40px]">
            {leak.reference}
          </p>
          <button
            type="button"
            onClick={handleCopy}
            className="mt-1.5 h-[25px] min-w-[54px] cursor-pointer rounded-full border border-[#6b7a8a] px-2.5 text-xs font-bold text-[#6b7a8a] hover:bg-white print:hidden"
          >
            <span aria-live="polite">{copyLabel}</span>
          </button>
        </div>

        {/* Details */}
        <dl className="mt-5 grid items-start gap-3 text-left sm:grid-cols-3">
          {details.map(({ label, value }) => (
            <div key={label} className="rounded-[14px] bg-[#f3f7fa] p-3.5">
              <dt className="text-[11px] font-bold leading-[14px] text-[#6b7a8a]">
                {label}
              </dt>
              <dd className="mt-1 break-words text-[13px] font-bold leading-4 text-[#12202b]">
                {value}
              </dd>
            </div>
          ))}
        </dl>

        {/* What happens next */}
        <ol className="mt-5 grid gap-3 text-left sm:grid-cols-3">
          {STEPS.map(({ tag, title, style }) => (
            <li key={title} className="rounded-[14px] border border-[#e3ebf2] p-3.5">
              <span
                className={`inline-flex h-5 items-center rounded-full px-2.5 text-[10px] font-bold ${style}`}
              >
                {tag}
              </span>
              <p className="mt-2 text-sm font-bold leading-[21px] text-[#12202b]">
                {title}
              </p>
            </li>
          ))}
        </ol>

        {/* Actions */}
        <div className="mt-5 flex flex-col items-center justify-center gap-3 sm:flex-row print:hidden">
          <ActionButton
            type="button"
            onClick={onReportAnother}
            label="Report another leak"
            className={PRIMARY_BUTTON}
          />
          <ActionButton
            type="button"
            onClick={() => window.print()}
            label="Print reference"
            className={SECONDARY_BUTTON}
          />
          <ActionButton
            type="button"
            onClick={onViewHistory}
            label="View in history"
            className={SECONDARY_BUTTON}
          />
        </div>
      </Card>
    </div>
  );
}