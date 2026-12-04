    import React from "react";
import Card from "./OldCard";

const BADGE_TONES = {
  success: "bg-[#dcf6e8] text-[#127a4b]",
  warning: "bg-[#fdf0d5] text-[#9a6100]",
  neutral: "bg-[#f1f5f7] text-[#5f6f7e]",
};

export type BadgeTone = keyof typeof BADGE_TONES;

export interface StatCardProps {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: React.ReactNode;
  badge?: React.ReactNode;
  badgeTone?: BadgeTone;
  className?: string;
}

export default function StatCard({
  icon: Icon,
  label,
  value,
  badge,
  badgeTone = "neutral",
  className = "",
}: StatCardProps) {
  return (
    <Card className={`min-w-0 p-4 sm:pb-[18px] sm:pl-5 sm:pr-3 sm:pt-5 ${className}`}>
      <div className="flex items-center gap-2.5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#ddeffd] text-[#1e8fe1]">
          <Icon className="size-5" />
        </span>
        <h3 className="text-[13px] font-semibold text-[#5b6b7a] sm:text-sm">
          {label}
        </h3>
      </div>

      {/* The badge moves below the value when the card is narrow */}
      <div className="mt-3 flex flex-wrap items-center gap-x-[11px] gap-y-1 sm:mt-3.5">
        <p className="text-[32px] font-extrabold leading-12 text-[#0f2233] sm:text-[40px]">
          {value}
        </p>
        {badge && (
          <span
            className={`whitespace-nowrap rounded-full px-2.5 text-[11px] font-bold leading-[22px] ${BADGE_TONES[badgeTone]}`}
          >
            {badge}
          </span>
        )}
      </div>
    </Card>
  );
}