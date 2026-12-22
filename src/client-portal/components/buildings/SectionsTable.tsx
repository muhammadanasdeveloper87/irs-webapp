import React from "react";

import Card from "@/client-portal/components/card/Card";
import type { BuildingRoofSection } from "@/services/buildings.service";

const FIRST = "pl-4 pr-2 sm:pl-6";
const CELL = "pr-3";

function warrantyText(value: boolean | null): string {
  if (value === true) return "Covered";
  if (value === false) return "Not covered";
  return "Not recorded";
}

export default function SectionsTable({
  sections,
}: {
  sections: BuildingRoofSection[];
}) {
  return (
    <Card className="overflow-x-auto">
      <table className="w-full text-left">
        <caption className="sr-only">Roof sections recorded for this building</caption>
        <thead className="bg-[#f3f7fa] text-[11px] font-bold uppercase text-[#5f6f7e]">
          <tr className="h-[38px]">
            <th scope="col" className={`${FIRST} sm:w-[24%]`}>
              Section
            </th>
            <th scope="col" className={`${CELL} whitespace-nowrap`}>
              Sq ft
            </th>
            <th scope="col" className={`${CELL} sm:w-[24%]`}>
              Roof system
            </th>
            <th scope="col" className={`${CELL} sm:w-[20%]`}>
              Condition
            </th>
            <th scope="col" className="pr-4">
              Warranty
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#e6eef3] text-[13px] text-[#12202b] sm:text-sm">
          {sections.length === 0 ? (
            <tr>
              <td colSpan={5} className="px-4 py-8 text-center text-sm text-[#647482]">
                No roof sections have been recorded for this building.
              </td>
            </tr>
          ) : (
            sections.map((section) => (
              <tr key={section.id} className="h-[55px]">
                <th scope="row" className={`${FIRST} whitespace-nowrap font-bold`}>
                  {section.label}
                </th>
                <td className={`${CELL} whitespace-nowrap`}>
                  {section.squareFeet === null
                    ? "—"
                    : section.squareFeet.toLocaleString("en-US")}
                </td>
                <td className={CELL}>{section.membrane || "—"}</td>
                <td className={CELL}>{section.condition || "Not recorded"}</td>
                <td className="pr-4">
                  <span
                    className={
                      section.warranty === true
                        ? "font-semibold text-emerald-700"
                        : "text-[#647482]"
                    }
                  >
                    {warrantyText(section.warranty)}
                  </span>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </Card>
  );
}
