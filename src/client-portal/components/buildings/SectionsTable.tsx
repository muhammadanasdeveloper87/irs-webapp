import React from "react";
import Card from "@/client-portal/components/card/Card";
import type { RoofSection } from "@/client-portal/data/buildings";
import WarrantyBadge from "./WarrantyBadge";

const FIRST = "pl-4 pr-2 sm:pl-6";
const CELL = "pr-2";

export default function SectionsTable({ sections }: { sections: RoofSection[] }) {
  return (
    <Card className="overflow-x-auto">
      <table className="w-full text-left">
        <caption className="sr-only">Roof sections</caption>
        <thead className="bg-[#f3f7fa] text-[11px] font-bold uppercase text-[#5f6f7e]">
          <tr className="h-[38px]">
            <th scope="col" className={`${FIRST} sm:w-[20%]`}>Section</th>
            <th scope="col" className={`${CELL} whitespace-nowrap sm:w-[23%]`}>Sq ft</th>
            <th scope="col" className={`${CELL} sm:w-[39%]`}>Warranty</th>
            <th scope="col" className="pr-3">Leaks</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#e6eef3] text-[13px] text-[#12202b] sm:text-sm">
          {sections.map((section) => (
            <tr key={section.name} className="h-[55px]">
              <th scope="row" className={`${FIRST} whitespace-nowrap font-bold`}>
                {section.name}
              </th>
              <td className={CELL}>{section.areaSqFt.toLocaleString("en-US")}</td>
              <td className={CELL}>
                <WarrantyBadge status={section.warranty.status}>
                  {section.warranty.status === "active" ? "Active" : "Expiring"} · {section.warranty.year}
                </WarrantyBadge>
              </td>
              <td className="pr-3">{section.leaks}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
