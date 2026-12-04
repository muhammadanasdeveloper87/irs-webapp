"use client";

import React from "react";
import { HiOutlineMagnifyingGlass } from "react-icons/hi2";
import cn from "../cn";

export interface FilterBarProps {
  placeholder?: string;
  handleChange?: (value: string) => void;
  value?: string;
  children?: React.ReactNode;
  className?: string;
}

export default function FilterBar({
  placeholder = "Search by reference, client, building",
  handleChange,
  value,
  children,
  className = "",
}: FilterBarProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-stretch gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm lg:flex-row lg:items-center",
        className
      )}
    >
      <div className="relative min-w-0 flex-1">
        <HiOutlineMagnifyingGlass className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={value ?? ""}
          onChange={(e) => handleChange?.(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-xl border border-transparent bg-slate-50/90 py-2.5 pl-10 pr-4 text-sm text-slate-800 placeholder:text-slate-400 transition-colors focus:border-[#0ea5e9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0ea5e9]/20"
        />
      </div>

      {children && (
        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          {children}
        </div>
      )}
    </div>
  );
}
