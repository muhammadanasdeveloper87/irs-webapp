import React from "react";
import Link from "next/link";
import Card from "@/client-portal/components/card/Card";
import type { Building } from "@/client-portal/data/buildings";
import SafeImage from "./SafeImage";
import WarrantyBadge from "./WarrantyBadge";

const CHIP =
  "whitespace-nowrap rounded-full bg-[#f1f5f7] px-2.5 text-[11px] font-bold leading-[22px] text-[#5f6f7e]";

export default function BuildingCard({ building }: { building: Building }) {
  const { id, name, address, areaSqFt, sections, warrantyStatus, openLeaks } =
    building;

  return (
    <Card className="flex h-full min-w-0 flex-col px-4 pb-[15px] pt-4">
      <SafeImage src={building.imageUrl} alt={name} className="h-[170px] sm:h-[150px]" />

      <h2 className="mt-3.5 truncate text-base font-extrabold leading-[22px] text-[#12202b]" title={name}>
        {name}
      </h2>
      <p className="mt-px text-xs leading-4 text-[#647482]">{address}</p>

      <div className="mb-3.5 mt-[13px] flex flex-wrap gap-2">
        <span className={CHIP}>{areaSqFt.toLocaleString("en-US")} sq ft</span>
        <span className={CHIP}>
          {sections.length} {sections.length === 1 ? "section" : "sections"}
        </span>
        <WarrantyBadge status={warrantyStatus}>
          Warranty {warrantyStatus === "active" ? "Active" : "Expiring"}
        </WarrantyBadge>
      </div>

      <div className="mt-auto flex items-center justify-between gap-3 border-t border-[#e6eef3] pt-[13px] text-[13px] font-bold leading-[18px]">
        <span className={openLeaks > 0 ? "text-[#9a6100]" : "text-[#127a4b]"}>
          {openLeaks} open {openLeaks === 1 ? "leak" : "leaks"}
        </span>
        <Link
          href={`/client/buildings/${id}`}
          aria-label={`View building: ${name}`}
          className="-my-2 py-2 text-[#0e90d2] hover:text-[#04699e] hover:underline"
        >
          View building
        </Link>
      </div>
    </Card>
  );
}
