import React from "react";
import Card from "./OldCard";

export interface DetailItem {
  label: string;
  value: React.ReactNode;
}

export interface DetailsCardProps {
  title: string;
  items: DetailItem[];
  className?: string;
}

export default function DetailsCard({
  title,
  items,
  className = "",
}: DetailsCardProps) {
  return (
    <Card className={`px-5 pb-3 pt-5 sm:px-7 sm:pt-[27px] ${className}`}>
      <h2 className="text-base font-extrabold leading-[22px] text-[#12202b]">
        {title}
      </h2>

      <dl className="divide-y divide-[#e6eef3]">
        {items.map((item) => (
          <div
            key={item.label}
            className="flex min-h-12 flex-col justify-center gap-0.5 py-3 text-[13px] leading-5 sm:flex-row sm:items-center sm:justify-start sm:gap-0 sm:py-3.5"
          >
            <dt className="shrink-0 text-[#647482] sm:w-[146px]">
              {item.label}
            </dt>
            <dd className="min-w-0 break-words font-bold text-[#12202b]">
              {item.value}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}