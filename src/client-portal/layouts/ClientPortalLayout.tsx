"use client";

import React from "react";
import HeaderNavbar from "./Header";
import HeaderBanner from "./HeaderBanner";

export default function ClientPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#f0f5f9]">
      <HeaderNavbar />
      <main className="px-4 pb-6 pt-4 sm:px-6 sm:pt-7 lg:px-10">
        <HeaderBanner className="mb-4 sm:mb-6" />
        {children}
      </main>
    </div>
  );
}
