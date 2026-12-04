import React from "react";
import { HiXMark } from "react-icons/hi2";

export interface HeadingTitleProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  handleClose?: () => void;
  className?: string;
}

export default function HeadingTitle({
  title,
  subtitle,
  actions,
  handleClose,
  className = "",
}: HeadingTitleProps) {
  return (
    <div className={`mb-5 flex items-start justify-between gap-4 ${className}`}>
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions || (handleClose && (
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close"
          className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
        >
          <HiXMark className="size-5" />
        </button>
      ))}
    </div>
  );
}
