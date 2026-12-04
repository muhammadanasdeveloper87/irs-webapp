import React from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import BuildingCard from "@/client-portal/components/buildings/BuildingCard";
import { BUILDINGS } from "@/client-portal/data/buildings";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap" });

export default function Buildings() {
  return (
    <ul
      className={`${jakarta.className} grid grid-cols-1 gap-4 antialiased sm:grid-cols-2 sm:gap-5 lg:grid-cols-3`}
    >
      {BUILDINGS.map((building) => (
        <li key={building.id} className="min-w-0">
          <BuildingCard building={building} />
        </li>
      ))}
    </ul>
  );
}
