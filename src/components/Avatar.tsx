import React from "react";
import cn from "./cn";

export interface AvatarProps {
  name?: string;
  initials?: string;
  color?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const colors: Record<string, string> = {
  brand: "bg-[#0ea5e9]",
  sky: "bg-[#0ea5e9]",
  violet: "bg-[#6D4AE8]",
  purple: "bg-purple-600",
  amber: "bg-[#FF7A59]",
  emerald: "bg-emerald-500",
  green: "bg-emerald-500",
  slate: "bg-slate-500",
  rose: "bg-rose-500",
};

export function Avatar({
  name = "",
  initials,
  color = "brand",
  size = "md",
  className = "",
}: AvatarProps) {
  const letters =
    initials ||
    name
      .split(/\s+/)
      .filter(Boolean)
      .map((x) => x[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

  const sizeClasses = {
    sm: "size-7 text-[11px]",
    md: "size-8 text-xs",
    lg: "size-10 text-sm",
  }[size];

  return (
    <span
      title={name}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white select-none",
        colors[color] || colors.brand,
        sizeClasses,
        className
      )}
    >
      {letters}
    </span>
  );
}

export function AvatarGroup({
  people = [],
  size = "sm",
}: {
  people: AvatarProps[];
  size?: "sm" | "md" | "lg";
}) {
  return (
    <div className="flex -space-x-1.5 items-center">
      {people.map((person, i) => (
        <Avatar
          key={`${person.name || ""}-${i}`}
          {...person}
          size={size}
          className="ring-2 ring-white"
        />
      ))}
    </div>
  );
}

export default Avatar;
