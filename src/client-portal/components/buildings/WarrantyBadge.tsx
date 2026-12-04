import React from "react";
import type { WarrantyStatus } from "@/client-portal/data/buildings";

const TONES: Record<WarrantyStatus, string> = {
  active: "bg-[#dcf6e8] text-[#127a4b]",
  expiring: "bg-[#fdf0d5] text-[#9a6100]",
};

export default function WarrantyBadge({
  status,
  children,
}: {
  status: WarrantyStatus;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2.5 text-[11px] font-bold leading-[22px] ${TONES[status]}`}
    >
      {children}
    </span>
  );
}
