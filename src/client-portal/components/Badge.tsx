import React from "react";
import cn from "./cn";

export interface BadgeProps {
  children?: React.ReactNode;
  label?: React.ReactNode;
  variant?: "status" | "type" | "condition" | "roofSystem" | "default";
  value?: string;
  className?: string;
}

const statusColors: Record<string, string> = {
  New: "bg-sky-50 text-sky-600 border border-sky-100",
  "In Progress": "bg-amber-50 text-amber-700 border border-amber-100",
  "Needs Approval": "bg-rose-50 text-rose-600 border border-rose-100",
  Completed: "bg-emerald-50 text-emerald-700 border border-emerald-100",
};

const conditionColors: Record<string, string> = {
  Good: "bg-emerald-50 text-emerald-700 border border-emerald-100",
  Fair: "bg-amber-50 text-amber-700 border border-amber-100",
  Poor: "bg-rose-50 text-rose-600 border border-rose-100",
};

const typeColors: Record<string, string> = {
  Leak: "bg-sky-50 text-sky-600 border border-sky-100",
  "Roofing PM": "bg-sky-50 text-sky-600 border border-sky-100",
  "HVAC PM": "bg-sky-50 text-sky-600 border border-sky-100",
  Custom: "bg-slate-100 text-slate-600 border border-slate-200/60",
};

export default function Badge({
  children,
  label,
  variant = "status",
  value,
  className = "",
}: BadgeProps) {
  const content = children || label || value || "";
  const key = String(content);

  let colorClass = "bg-sky-50 text-sky-600 border border-sky-100";

  if (variant === "status" && statusColors[key]) {
    colorClass = statusColors[key];
  } else if (variant === "type" && typeColors[key]) {
    colorClass = typeColors[key];
  } else if (variant === "condition" && conditionColors[key]) {
    colorClass = conditionColors[key];
  } else if (statusColors[key]) {
    colorClass = statusColors[key];
  } else if (typeColors[key]) {
    colorClass = typeColors[key];
  }

  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full px-3 py-0.5 text-xs font-semibold",
        colorClass,
        className
      )}
    >
      {content}
    </span>
  );
}
