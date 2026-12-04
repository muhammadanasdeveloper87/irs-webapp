"use client";

import React from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import RoofingPmList from "@/client-portal/components/roofing-pms/RoofingPmList";
import LeakStatusBadge from "@/client-portal/components/leaks/LeakStatusBadge";
import { ROOFING_PMS } from "@/client-portal/data/roofingPms";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap" });

export default function RoofingPmsPage() {
  return (
    <div className={`${jakarta.className} min-w-0 antialiased`}>
      <RoofingPmList
        records={ROOFING_PMS}
        // Same colors as the leak statuses
        renderStatus={(status) => <LeakStatusBadge status={status} />}
      />
    </div>
  );
}
