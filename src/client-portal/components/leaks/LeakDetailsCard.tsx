import React from "react";
import Card from "@/client-portal/components/card/Card";
import type { Leak } from "@/client-portal/data/leaks";

export default function LeakDetailsCard({ leak }: { leak: Leak }) {
  const rows = [
    ["Building", leak.building],
    ["Section", leak.section],
    ["Reference", leak.id],
    ["Reported by", leak.reporter.name],
    ["Crew", leak.crew],
    ["Updated", leak.updatedDetail],
  ];

  return (
    <Card className="px-4 pb-[17px] pt-5 sm:px-6 sm:pt-6">
      <h2 className="text-base font-extrabold leading-[22px] text-[#12202b]">Details</h2>
      <dl className="mt-[5px]">
        {rows.map(([label, value]) => (
          <div key={label} className="grid min-h-[30px] grid-cols-[minmax(0,146px)_minmax(0,1fr)] items-center gap-x-2 py-[5px] text-[13px] leading-5 lg:gap-x-0">
            <dt className="text-[#6b7a8a]">{label}</dt>
            <dd className="break-words font-bold text-[#12202b]">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
