import React from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import { FiUsers, FiBriefcase } from "react-icons/fi";
import StatCard, { StatCardProps } from "@/client-portal/components/card/StatCard";
import DetailsCard, { DetailItem } from "@/client-portal/components/card/DetailsCard";
import NoticeCard from "@/client-portal/components/card/NoticeCard";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap" });

// Sample data from the design. Replace with your API data.
const STATS: StatCardProps[] = [
  {
    icon: FiUsers,
    label: "Buildings",
    value: 22,
    badge: "2 with roofing",
    badgeTone: "success",
  },
  {
    icon: FiBriefcase,
    label: "Open leaks",
    value: 48,
    badge: "1 in progress",
    badgeTone: "warning",
  },
  {
    icon: FiBriefcase,
    label: "Roofing PMs",
    value: 3,
    badge: "Next: Feb 7",
    badgeTone: "warning",
  },
  {
    icon: FiBriefcase,
    label: "Last update",
    value: "Today",
    badge: "L-00147 · 11:20 AM",
    badgeTone: "neutral",
  },
];

const ORGANIZATION: DetailItem[] = [
  { label: "Organization", value: "Harbor Bistro Punch Merchant" },
  {
    label: "Address",
    value: "892 West Madison Street, Chicago, IL 60661-3847",
  },
  { label: "Client ID", value: "C-0022" },
  { label: "Services", value: "Roofing + HVAC" },
  { label: "Client since", value: "March 2024" },
];

export default function Clients() {
  return (
    <div className={`${jakarta.className} space-y-4 antialiased sm:space-y-6`}>
      <section
        aria-label="Summary"
        className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4 min-[1180px]:grid-cols-4"
      >
        {STATS.map((stat) => (
          <StatCard key={stat.label} {...stat} />
        ))}
      </section>

      <div className="grid items-start gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_420px]">
        <DetailsCard title="Organization" items={ORGANIZATION} />
        <NoticeCard
          title="Need to update your details?"
          description="Contact your IRS account manager. Profile changes are made by IRS staff."
        />
      </div>
    </div>
  );
}