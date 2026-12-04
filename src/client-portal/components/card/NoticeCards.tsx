import React from "react";

export interface NoticeCardProps {
  title: string;
  description: React.ReactNode;
  className?: string;
  /** Optional content under the text, e.g. a button */
  children?: React.ReactNode;
}

export default function NoticeCards({
  title,
  description,
  className = "",
  children,
}: NoticeCardProps) {
  return (
    <aside
      className={`rounded-3xl bg-[#e5f5fc] p-5 text-[#00619a] sm:px-6 sm:py-[23px] ${className}`}
    >
      <h2 className="text-base font-extrabold leading-[22px]">{title}</h2>
      <p className="mt-2 text-[13px] leading-[18px]">{description}</p>
      {children}
    </aside>
  );
}
