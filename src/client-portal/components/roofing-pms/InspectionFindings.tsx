import React from "react";
import Card from "@/client-portal/components/card/Card";
import type { PmFinding } from "@/client-portal/data/roofingPms";

const PILL = "whitespace-nowrap rounded-full px-2.5 text-xs font-bold leading-[23px]";
const WARNING = "bg-[#fdf0d5] text-[#a86800]";
const OK = "bg-[#dcf6e8] text-[#13854f]";

export default function InspectionFindings({ findings }: { findings: PmFinding[] }) {
  const attention = findings.filter((finding) => finding.issue).length;

  return (
    <Card className="px-4 pb-2.5 pt-5 sm:px-6 sm:pt-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-extrabold leading-[23px] text-[#12202b]">
          Inspection findings
        </h2>
        <span className={`${PILL} ${attention > 0 ? WARNING : OK}`}>
          {attention > 0
            ? `${attention} of ${findings.length} need attention`
            : "No issues found"}
        </span>
      </div>

      <ul className="divide-y divide-[#e2ecf2]">
        {findings.map((finding) => (
          <li
            key={finding.title}
            className={`flex items-center justify-between gap-3 ${
              finding.note ? "min-h-[87px] py-5" : "min-h-[76px] py-4"
            }`}
          >
            <div className="min-w-0">
              <h3 className="text-sm font-bold leading-5 text-[#12202b]">{finding.title}</h3>
              {finding.note && (
                <p className="text-xs leading-4 text-[#6b7a8a]">{finding.note}</p>
              )}
            </div>
            <span className={`${PILL} ${finding.issue ? WARNING : OK}`}>
              {finding.issue ?? "None"}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
