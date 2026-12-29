"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import {
  HiOutlineHome,
  HiChevronUpDown,
  HiXMark,
  HiArrowRightOnRectangle,
  HiExclamationTriangle,
  HiArrowRight,
} from "react-icons/hi2";
import { administrationNavData, navData } from "./sidemenuNav";
import { Avatar } from "@/components/Avatar";
import { LuHouse } from "react-icons/lu";
import store from "@/store";
import { type AuthUser } from "@/utils/authSession";
import { signOut } from "@/utils/signOut";

interface SidebarProps {
  closeMobileMenu?: () => void;
}

export default function   Sidebar({ closeMobileMenu }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const dispatch = useDispatch<typeof store.dispatch>();
  const user = useSelector(
    (state: { auth: { user: AuthUser | null } }) => state.auth.user,
  );
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const userName = user?.name || "Admin";
  const userRole = user?.role || "Admin";
  const visibleNavData = userRole === "Admin"
    ? navData
    : navData.filter((item) => item.url === "/jobs");
  const visibleAdministrationNavData = userRole === "Admin" ? administrationNavData : [];

  const handleLogout = () => {
    void signOut(dispatch, router);
  };

  return (
    <aside className="w-64 bg-[#0d1726] flex flex-col justify-between p-5 select-none text-slate-300 shrink-0 fixed top-0 left-0 bottom-0 z-50 overflow-y-auto">
      {/* Top Section */}
      <div className="flex flex-col">
        {/* Brand Header */}
        <div className="flex items-center justify-between">
          <Link href={userRole === "Admin" ? "/dashboard" : "/jobs"} className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-2xl bg-[#0ea5e9] flex items-center justify-center text-white shadow-lg shadow-sky-500/25 group-hover:scale-105 transition-transform">
              <LuHouse className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-white font-bold text-base tracking-tight leading-snug">
                {userRole === "Admin" ? "IRS Admin" : "IRS Team"}
              </h1>
              <p className="text-xs text-[#5B6B78] font-normal leading-none">
                Roofing &amp; HVAC
              </p>
            </div>
          </Link>

          {closeMobileMenu && (
            <button
              onClick={closeMobileMenu}
              className="lg:hidden p-1.5 rounded-xl text-[#5B6B78] hover:text-white hover:bg-slate-800 transition-colors"
            >
              <HiXMark className="w-6 h-6" />
            </button>
          )}
        </div>

        {/* Menu Label */}
        <div className="mt-8 mb-2 px-3">
          <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
            OPERATIONS
          </span>
        </div>

        {/* Nav Items */}
        <nav className="space-y-1.5">
          {visibleNavData.map((item, index) => {
            const isSelected =
              pathname === item.url ||
              (item.url !== "/" && pathname.startsWith(`${item.url}/`));

            return (
              <Link
                key={index}
                href={item.url}
                onClick={closeMobileMenu}
                className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl text-sm font-semibold font-sans transition-all group ${
                  isSelected
                    ? "bg-[#0ea5e9] text-white shadow-md shadow-sky-500/25 font-semibold"
                    : "text-[#5B6B78] hover:text-white hover:bg-slate-800/60"
                }`}
              >
                <span
                  className={
                    isSelected
                      ? "text-white"
                      : "text-[#5B6B78] group-hover:text-white"
                  }
                >
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>

                {item.badge && (
                  <span className="ml-auto px-2 py-0.5 rounded-full bg-rose-500 text-white text-[11px] font-bold flex items-center justify-center leading-none">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Menu Label */}
        {userRole === "Admin" && (
          <>
          <div className="mt-8 mb-2 px-3">
          <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
            ADMINISTRATION
          </span>
        </div>

        {/* Administration Nav Data Items */}
        <nav className="space-y-1.5">
          {visibleAdministrationNavData.map((item, index) => {
            const isSelected =
              pathname === item.url ||
              (item.url !== "/" && pathname.startsWith(`${item.url}/`));

            return (
              <Link
                key={index}
                href={item.url}
                onClick={closeMobileMenu}
                className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl text-sm font-semibold font-sans transition-all group ${
                  isSelected
                    ? "bg-[#0ea5e9] text-white shadow-md shadow-sky-500/25 font-semibold"
                    : "text-[#5B6B78] hover:text-white hover:bg-slate-800/60"
                }`}
              >
                <span
                  className={
                    isSelected
                      ? "text-[white]"
                      : "text-[#5B6B78] group-hover:text-white"
                  }
                >
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>

                {item.badge && (
                  <span className="ml-auto px-2 py-0.5 rounded-full bg-rose-500 text-white text-[11px] font-bold flex items-center justify-center leading-none">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
          </>
        )}
      </div>

      {/* Bottom Section */}
      <div className="mt-6 flex flex-col gap-4">
        {/* Approvals waiting card (from Screenshot 31) */}
        {/* {isDashboardPage && (
          <div className="bg-white rounded-3xl p-5 shadow-sm text-slate-900 animate-fade-in">
            <div className="w-8 h-8 rounded-xl bg-slate-900 text-white flex items-center justify-center mb-3">
              <HiExclamationTriangle className="w-4 h-4 text-white" />
            </div>
            <h3 className="font-bold text-sm text-slate-900 leading-snug">
              3 approvals waiting
            </h3>
            <p className="text-xs text-slate-500 mt-1 mb-3.5 leading-relaxed">
              The oldest request has been waiting 2 days.
            </p>
            <Link
              href="/jobs"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#0ea5e9] hover:bg-[#0284c7] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
            >
              <span>Review now</span>
              <HiArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )} */}

        {/* Profile Card & Dropdown */}
        <div className="relative">
          {showProfileMenu && (
            <div className="absolute bottom-full left-0 right-0 mb-2 bg-[#152238] border border-slate-700/60 rounded-2xl p-2 shadow-xl z-50">
              <div className="px-3 py-2 border-b border-slate-700/50 mb-1">
                <p className="text-xs font-semibold text-white">{userName}</p>
                <p className="text-[11px] text-[#5B6B78]">Signed in as {userRole}</p>
              </div>
              <button
                type="button"
                onClick={(event) => { event.preventDefault(); event.stopPropagation(); handleLogout(); }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
              >
                <HiArrowRightOnRectangle className="w-4 h-4" />
                <span>Log out</span>
              </button>
            </div>
          )}

          <div
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            className="bg-white rounded-2xl p-2.5 flex items-center justify-between shadow-sm cursor-pointer hover:bg-slate-50 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Avatar
                name={userName}
                initials={userName.slice(0, 2).toUpperCase()}
                size="sm"
              />
              <div className="min-w-0">
                <span className="text-sm font-bold text-slate-900 leading-tight block truncate">
                  {userName}
                </span>
                <span className="text-xs text-[#5B6B78] font-medium leading-tight block truncate">
                  {userRole}
                </span>
              </div>
            </div>
            <HiChevronUpDown className="w-5 h-5 text-[#5B6B78] shrink-0 ml-1" />
          </div>
        </div>
      </div>
    </aside>
  );
}
