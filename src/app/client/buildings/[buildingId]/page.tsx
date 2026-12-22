"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { FiArrowLeft, FiHome, FiWind } from "react-icons/fi";

import Card from "@/client-portal/components/card/Card";
import NoticeCard from "@/client-portal/components/card/NoticeCard";
import RoofImage from "@/client-portal/components/buildings/RoofImage";
import SectionsTable from "@/client-portal/components/buildings/SectionsTable";
import {
  buildingsApi,
  getApiErrorMessage,
  type BuildingRecord,
} from "@/services/buildings.service";

function buildingTypeLabel(type: BuildingRecord["type"]): string {
  switch (type) {
    case "BOTH":
      return "Roofing + HVAC";
    case "HVAC":
      return "HVAC";
    default:
      return "Roofing";
  }
}

function warrantyLabel(value: BuildingRecord["warrantySummary"]): string {
  switch (value) {
    case "ALL":
      return "All recorded roof sections have warranty coverage";
    case "SOME":
      return "Some recorded roof sections have warranty coverage";
    default:
      return "No roof warranty coverage recorded";
  }
}

export default function BuildingDetailsPage() {
  const params = useParams<{ buildingId: string }>();
  const buildingId = params.buildingId;

  const [building, setBuilding] = useState<BuildingRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadBuilding() {
      setLoading(true);
      setError("");

      try {
        const result = await buildingsApi.get(buildingId);
        if (!cancelled) setBuilding(result);
      } catch (requestError) {
        if (!cancelled) {
          setBuilding(null);
          setError(getApiErrorMessage(requestError));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    if (buildingId) void loadBuilding();

    return () => {
      cancelled = true;
    };
  }, [buildingId]);

  if (loading) {
    return (
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]" aria-busy="true">
        <div className="h-[420px] animate-pulse rounded-3xl bg-white" />
        <div className="h-[300px] animate-pulse rounded-3xl bg-white" />
      </div>
    );
  }

  if (!building) {
    return (
      <Card className="px-5 py-10 text-center">
        <h1 className="text-lg font-extrabold text-[#12202b]">
          Building unavailable
        </h1>
        <p role="alert" className="mt-2 text-sm text-[#647482]">
          {error || "This building could not be found or is no longer available."}
        </p>
        <Link
          href="/client/buildings"
          className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[#0e90d2] hover:underline"
        >
          <FiArrowLeft aria-hidden />
          Back to buildings
        </Link>
      </Card>
    );
  }

  return (
    <div className="grid items-start gap-4 antialiased sm:gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <Card className="min-w-0 space-y-5 p-4 sm:p-5">
        <div>
          <Link
            href="/client/buildings"
            className="mb-3 inline-flex items-center gap-2 text-xs font-bold text-[#0e90d2] hover:underline"
          >
            <FiArrowLeft aria-hidden />
            All buildings
          </Link>
          <h1 className="text-xl font-extrabold text-[#12202b]">
            {building.name}
          </h1>
          <p className="mt-1 text-sm text-[#647482]">
            {building.address || "Address not provided"}
          </p>
          <span className="mt-3 inline-flex rounded-full bg-[#e5f4fc] px-3 py-1 text-xs font-bold text-[#176ba8]">
            {buildingTypeLabel(building.type)}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-[#f3f7fa] p-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#647482]">
              <FiHome aria-hidden />
              Roof sections
            </div>
            <p className="mt-2 text-2xl font-extrabold text-[#12202b]">
              {building.roofSectionCount}
            </p>
          </div>
          <div className="rounded-2xl bg-[#f3f7fa] p-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#647482]">
              <FiWind aria-hidden />
              HVAC units
            </div>
            <p className="mt-2 text-2xl font-extrabold text-[#12202b]">
              {building.hvacUnitCount}
            </p>
          </div>
        </div>

        {building.totalRoofAreaSqFt > 0 && (
          <div className="rounded-2xl bg-[#f3f7fa] p-3">
            <p className="text-xs font-semibold text-[#647482]">
              Total recorded roof area
            </p>
            <p className="mt-1 text-xl font-extrabold text-[#12202b]">
              {building.totalRoofAreaSqFt.toLocaleString("en-US")} sq ft
            </p>
          </div>
        )}

        <RoofImage
          buildingName={building.name}
          sections={building.roofSections.map((section) => section.label)}
        />
      </Card>

      <div className="min-w-0 space-y-4 sm:space-y-5">
        <SectionsTable sections={building.roofSections} />

        <Card className="p-4">
          <h2 className="text-sm font-extrabold text-[#12202b]">
            Warranty overview
          </h2>
          <p className="mt-2 text-sm leading-6 text-[#647482]">
            {warrantyLabel(building.warrantySummary)}.
          </p>
        </Card>

        <NoticeCard
          title="Report a problem"
          description="Spotted a leak or another issue? Ask your custodian to report it through the Custodian Portal."
        />
      </div>
    </div>
  );
}
