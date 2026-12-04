// HeaderBanner
"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus_Jakarta_Sans } from "next/font/google";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap" });

export interface BannerSection {
  /** Tab text */
  label: string;
  /** Page route. Must match your folder structure */
  href: string;
  /** Big banner heading */
  title: string;
  /** Line under the heading */
  subtitle: string;
}

// Edit tabs, routes and text here
export const DASHBOARD_SECTIONS: BannerSection[] = [
  {
    label: "Client Info",
    href: "/client/clients",
    title: "Client Info",
    subtitle: "Always visible, regardless of which sections are enabled",
  },
  {
    label: "Buildings",
    href: "/client/buildings",
    title: "Buildings",
    subtitle:
      "Your organization’s buildings. HVAC-only buildings are not shown.",
  },
  {
    label: "Leaks",
    href: "/client/leaks",
    title: "Leaks",
    subtitle: "Leak reports for your organization.", // placeholder text
  },
  {
    label: "Roofing PMs",
    href: "/client/roofing-pms",
    title: "Roofing PMs",
    subtitle: "Roofing PMs for your organization.", // placeholder text
  },
];

export interface SectionBannerProps {
  sections?: BannerSection[];
  className?: string;
}

export default function HeaderBanner({
  sections = DASHBOARD_SECTIONS,
  className = "",
}: SectionBannerProps) {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);

  const currentPath = pathname.replace(/\/+$/, "") || "/";
  const active = sections.find((section) => currentPath.includes(section.href));

  // On small screens, keep the active tab in view
  useEffect(() => {
    const nav = navRef.current;
    const tab = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !tab) return;
    nav.scrollLeft = tab.offsetLeft - (nav.clientWidth - tab.offsetWidth) / 2;
  }, [currentPath]);

  // Pages that are not in the list (e.g. detail pages) get no banner
  if (!active) return null;

  return (
    <section
      className={`${jakarta.className} relative isolate flex min-h-[156px] flex-col overflow-hidden rounded-[20px] bg-[#176ba8] text-white antialiased sm:rounded-[28px] ${className}`}
    >
      {/* Slightly oversized so the image's own rounded corners never show */}
      <div
        aria-hidden
        className="absolute -inset-2.5 -z-10 bg-cover bg-[position:28%_50%] lg:bg-[length:100%_100%]"
        style={{ backgroundImage: "url(/assets/Banner.png)" }}
      />

      <div className="px-5 pt-5 sm:px-8 sm:pt-[30px]">
        <h1 className="text-2xl font-extrabold leading-8 sm:text-[30px] sm:leading-9">
          {active.title}
        </h1>
        <p className="mt-1.5 text-[13px] leading-5 text-white/85 sm:text-sm">
          {active.subtitle}
        </p>
      </div>

      <nav
        ref={navRef}
        aria-label="Dashboard sections"
        className="relative mt-auto overflow-x-auto pt-[18px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <ul className="flex w-max min-w-full gap-1 px-3 sm:px-8">
          {sections.map((section) => {
            const isActive = section.href === active.href;
            return (
              <li key={section.href} className="grow sm:grow-0">
                <Link
                  href={section.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex h-[42px] items-center justify-center whitespace-nowrap rounded-t-[16px] px-3 text-[13px] transition-colors focus-visible:outline-2 focus-visible:-outline-offset-4 sm:h-[46px] sm:rounded-t-[18px] sm:px-[22px] sm:text-sm ${
                    isActive
                      ? "bg-[#f0f5f9] font-bold text-[#12202b] focus-visible:outline-[#0e90d2]"
                      : "font-semibold text-white/90 hover:bg-white/10 hover:text-white focus-visible:outline-white"
                  }`}
                >
                  {section.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </section>
  );
}