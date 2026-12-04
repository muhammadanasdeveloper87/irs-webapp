import React from "react";
import { notFound } from "next/navigation";
import { Plus_Jakarta_Sans } from "next/font/google";
import Card from "@/client-portal/components/card/Card";
import NoticeCard from "@/client-portal/components/card/NoticeCard";
import RoofImage from "@/client-portal/components/buildings/RoofImage";
import ActivityList from "@/client-portal/components/buildings/ActivityList";
import SectionsTable from "@/client-portal/components/buildings/SectionsTable";
import { getBuildingById } from "@/client-portal/data/buildings";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap" });

export default async function BuildingDetailsPage({
  params,
}: {
  params: Promise<{ buildingId: string }>;
}) {
  const { buildingId } = await params;
  const building = getBuildingById(buildingId);

  if (!building) notFound();

  return (
    <div
      className={`${jakarta.className} grid items-start gap-4 antialiased sm:gap-6 lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_460px]`}
    >
      <Card className="min-w-0 space-y-4 p-4 sm:p-5">
        <RoofImage
          key={building.id}
          src={building.roofImageUrl}
          buildingName={building.name}
          sections={building.sections.map((section) => section.name)}
        />
        <ActivityList items={building.activity} />
      </Card>

      <div className="min-w-0 space-y-4 sm:space-y-5">
        <SectionsTable sections={building.sections} />
        <NoticeCard
          title="Report a problem"
          description="Spotted a leak? Ask your custodian to report it through the Custodian Portal."
        />
      </div>
    </div>
  );
}
