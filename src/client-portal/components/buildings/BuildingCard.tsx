import React from "react";
import Link from "next/link";
import Image from "next/image";
import { FiHome, FiLayers, FiWind } from "react-icons/fi";

import Card from "@/client-portal/components/card/Card";
import { buildingsApi, type BuildingRecord } from "@/services/buildings.service";

const CHIP =
  "inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[#f1f5f7] px-2.5 py-1 text-[11px] font-bold text-[#5f6f7e]";

function buildingTypeLabel(type: BuildingRecord["type"]): string {
  if (type === "BOTH") return "Roofing + HVAC";
  if (type === "HVAC") return "HVAC";
  return "Roofing";
}

function warrantyLabel(value: BuildingRecord["warrantySummary"]): string {
  if (value === "ALL") return "All roof sections covered";
  if (value === "SOME") return "Partially covered";
  return "No coverage recorded";
}

export default function BuildingCard({
  building,
}: {
  building: BuildingRecord;
}) {
  return (
    <Card className="flex h-full min-w-0 flex-col px-4 pb-4 pt-4">
      <div className="relative grid h-[150px] place-items-center overflow-hidden rounded-2xl bg-gradient-to-b from-[#e5f4fc] to-[#cce8f8]">
        <FiHome className="size-12 text-[#1989c6]" aria-hidden />
        {building.images?.[0] && (
          <Image
            src={buildingsApi.imageContentUrl(building.id, building.images[0].id)}
            alt={`${building.name} building`}
            fill
            unoptimized
            sizes="(max-width: 768px) 100vw, 33vw"
            onError={(event) => { event.currentTarget.style.display = "none"; }}
            className="object-cover"
          />
        )}
      </div>

      <h2
        className="mt-3.5 truncate text-base font-extrabold leading-[22px] text-[#12202b]"
        title={building.name}
      >
        {building.name}
      </h2>
      <p className="mt-1 min-h-8 text-xs leading-4 text-[#647482]">
        {building.address || "Address not provided"}
      </p>

      <div className="mb-3 mt-3 flex flex-wrap gap-2">
        <span className={CHIP}>{buildingTypeLabel(building.type)}</span>
        {building.totalRoofAreaSqFt > 0 && (
          <span className={CHIP}>
            {building.totalRoofAreaSqFt.toLocaleString("en-US")} sq ft
          </span>
        )}
        <span className={CHIP}>
          <FiLayers aria-hidden />
          {building.roofSectionCount} sections
        </span>
        {building.hvacUnitCount > 0 && (
          <span className={CHIP}>
            <FiWind aria-hidden />
            {building.hvacUnitCount} HVAC units
          </span>
        )}
      </div>

      <p className="mb-3 text-xs font-semibold text-[#647482]">
        {warrantyLabel(building.warrantySummary)}
      </p>

      <div className="mt-auto flex justify-end border-t border-[#e6eef3] pt-3 text-[13px] font-bold">
        <Link
          href={`/client/buildings/${encodeURIComponent(building.id)}`}
          aria-label={`View building: ${building.name}`}
          className="text-[#0e90d2] hover:text-[#04699e] hover:underline"
        >
          View building
        </Link>
      </div>
    </Card>
  );
}
