"use client";

import React from "react";
import ActionButton from "@/client-portal/components/actionButton";
import Card from "@/client-portal/components/card/Card";
import type { RoofingPm } from "@/client-portal/data/roofingPms";

function getSteps({ status, date, inspector }: RoofingPm) {
  const shortDate = date.split(",")[0];
  const steps = [
    { title: "Inspection created", detail: `${shortDate} · ${inspector}`, done: true },
    {
      title: "Inspection in review",
      detail: status === "New" ? "Next step" : status === "In Progress" ? "Current step" : "Done",
      done: status !== "New",
    },
  ];
  if (status !== "New") {
    steps.push({
      title: "Inspection completed",
      detail: status === "Completed" ? "Done" : "Next step",
      done: status === "Completed",
    });
  }
  return steps;
}

export default function PmProgress({ pm }: { pm: RoofingPm }) {
  const handleDownload = () => {
    // TODO: connect your PDF report API here
    console.log("Download report for", pm.id);
  };

  return (
    <Card className="p-4 sm:p-6">
      <h2 className="text-base font-extrabold leading-[22px] text-[#12202b]">Progress</h2>

      <ol className="mt-3 space-y-[13px]">
        {getSteps(pm).map((step) => (
          <li key={step.title} className="flex items-center gap-3">
            <span
              aria-hidden
              className={`size-3 shrink-0 rounded-full ${step.done ? "bg-[#0e90d2]" : "bg-[#e2ebf1]"}`}
            />
            <div className="min-w-0">
              <p className="text-[13px] font-bold leading-[18px] text-[#12202b]">{step.title}</p>
              <p className="text-xs leading-4 text-[#6b7a8a]">{step.detail}</p>
            </div>
          </li>
        ))}
      </ol>

      {/* "!" makes these win over ActionButton's own default styles */}
      <ActionButton
        type="button"
        label="Download report (PDF)"
        onClick={handleDownload}
        className="!mt-[13px] !flex !h-[46px] !w-full !cursor-pointer !items-center !justify-center !rounded-[14px] !border-0 !bg-[#e5f5fc] !bg-none !text-sm !font-bold !text-[#0e90d2] !shadow-none hover:!bg-[#d6eefa]"
      />
    </Card>
  );
}
