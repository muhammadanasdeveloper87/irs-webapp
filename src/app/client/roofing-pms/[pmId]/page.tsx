import React from "react";
import { notFound } from "next/navigation";
import { Plus_Jakarta_Sans } from "next/font/google";
import { FiUsers, FiBriefcase } from "react-icons/fi";
import StatCard from "@/client-portal/components/card/StatCard";
import InspectionFindings from "@/client-portal/components/roofing-pms/InspectionFindings";
import PhotoGallery from "@/client-portal/components/roofing-pms/PhotoGallery";
import PmProgress from "@/client-portal/components/roofing-pms/PmProgress";
import { getRoofingPmById } from "@/client-portal/data/roofingPms";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap" });

// Smaller value text than the Client Info stat cards
const STAT_STYLES =
  "[&_p]:!text-xl [&_p]:!leading-10 sm:[&_p]:!text-[30px]";

export default async function RoofingPmDetailsPage({
  params,
}: {
  params: Promise<{ pmId: string }>;
}) {
  const { pmId } = await params;
  const pm = getRoofingPmById(pmId);

  if (!pm) notFound();

  const stats = [
    { icon: FiUsers, label: "Inspector", value: pm.inspector },
    { icon: FiBriefcase, label: "Date", value: pm.date },
    { icon: FiBriefcase, label: "Weather", value: pm.weather },
    { icon: FiBriefcase, label: "Repairs made", value: pm.repairsMade },
  ];

  return (
    <div className={`${jakarta.className} space-y-4 antialiased sm:space-y-6`}>
      <section
        aria-label="Inspection summary"
        className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4 min-[1180px]:grid-cols-4"
      >
        {stats.map((stat) => (
          <StatCard key={stat.label} {...stat} className={STAT_STYLES} />
        ))}
      </section>

      <div className="grid items-start gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4 sm:space-y-5">
          <InspectionFindings findings={pm.findings} />
          <PhotoGallery photos={pm.photos} total={pm.photoCount} reference={pm.id} />
        </div>
        <PmProgress pm={pm} />
      </div>
    </div>
  );
}
