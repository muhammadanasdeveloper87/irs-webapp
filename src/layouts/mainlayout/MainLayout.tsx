"use client";

import React, { useState, Suspense } from "react";
import Sidebar from "../sidebar/Sidebar";
import { HiBars3 } from "react-icons/hi2";
import NotificationBell from "@/components/NotificationBell";

export default function MainLayout({ children }: { children: React.ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-[#f4f7fb]">
      {/* Desktop Sidebar */}
      <div className="hidden lg:block lg:h-full lg:w-64">
        <Suspense fallback={<aside className="w-64 bg-[#0d1726] h-screen" />}>
          <Sidebar />
        </Suspense>
      </div>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-sm lg:hidden animate-fade-in"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-64 h-full relative border-2 border-red-500"
            onClick={(e) => e.stopPropagation()}
          >
            <Suspense fallback={<aside className="w-64 bg-[#0d1726] h-full" />}>
              <Sidebar closeMobileMenu={() => setMobileMenuOpen(false)} />
            </Suspense>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile top bar */}
        <header className="lg:hidden flex items-center justify-between p-4 bg-[#0d1726] text-white border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#0ea5e9] flex items-center justify-center text-white font-bold text-xs">
              IRS
            </div>
            <span className="font-bold text-sm">IRS Workspace</span>
          </div>
          <div className="flex items-center gap-2">
            <NotificationBell dark />
            <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800"
            aria-label="Open menu"
          >
            <HiBars3 className="size-6" />
            </button>
          </div>
        </header>

        <div className="sticky top-0 z-30 hidden h-14 items-center justify-end border-b border-slate-200 bg-white px-6 lg:flex">
          <NotificationBell />
        </div>

        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
