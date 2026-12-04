import React from "react";
import { notFound } from "next/navigation";
import { Plus_Jakarta_Sans } from "next/font/google";
import LeakProgress from "@/client-portal/components/leaks/LeakProgress";
import LeakReportCard from "@/client-portal/components/leaks/LeakReportCard";
import LeakNotes from "@/client-portal/components/leaks/LeakNotes";
import LeakDetailsCard from "@/client-portal/components/leaks/LeakDetailsCard";
import ContactCard from "@/client-portal/components/leaks/ContactCard";
import { getLeakById } from "@/client-portal/data/leaks";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap" });

export default async function LeakDetailsPage({
  params,
}: {
  params: Promise<{ leakId: string }>;
}) {
  const { leakId } = await params;
  const leak = getLeakById(leakId);

  if (!leak) notFound();

  return (
    <div className={`${jakarta.className} space-y-4 antialiased sm:space-y-6`}>
      <LeakProgress status={leak.status} />

      <div className="grid items-start gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4 sm:space-y-5">
          <LeakReportCard leak={leak} />
          <LeakNotes notes={leak.notes} />
        </div>
        <div className="min-w-0 space-y-4 sm:space-y-5">
          <LeakDetailsCard leak={leak} />
          <ContactCard reference={leak.id} />
        </div>
      </div>
    </div>
  );
}
