"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { Plus_Jakarta_Sans } from "next/font/google";
import { FiHome, FiLogOut } from "react-icons/fi";
import { LuDroplets, LuHistory } from "react-icons/lu";
import ActionButton from "@/client-portal/components/actionButton";
import store from "@/store";
import { logoutUser } from "@/store/reducers/auth-slice";
import { AUTH_SESSION_KEY, type AuthUser } from "@/utils/authSession";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap" });

const NAV_TABS = [
  { label: "Report a leak", href: "/custodian/report-leak", icon: LuDroplets },
  { label: "History", href: "/custodian/history", icon: LuHistory },
];

export interface HeaderNavbarProps {
  /** Optional: overrides the name saved at login */
  userName?: string;
}

export default function HeaderNavbar({ userName }: HeaderNavbarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const dispatch = useDispatch<typeof store.dispatch>();
  const user = useSelector(
    (state: { auth: { user: AuthUser | null } }) => state.auth.user,
  );
  const name = userName?.trim() || user?.name || "";
  const initial = name.charAt(0).toUpperCase();

  const handleSignOut = () => {
    sessionStorage.removeItem(AUTH_SESSION_KEY);
    dispatch(logoutUser());
    router.replace("/login");
  };

  return (
    <header
      className={`${jakarta.className} sticky top-0 z-50 w-full bg-white antialiased shadow-[0_3px_12px_rgba(30,60,100,0.07)]`}
    >
      {/* Below lg: two rows (brand + user, then tabs). lg and up: one row */}
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 px-4 sm:px-6 lg:flex lg:h-[72px] lg:justify-between lg:px-10">
        {/* Brand */}
        <div className="flex h-16 shrink-0 items-center gap-2.5 sm:h-[72px] sm:gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-[#1e8fe1] text-white">
            <FiHome className="size-5" aria-hidden />
          </span>
          <div className="flex flex-col">
            <span className="text-base font-extrabold leading-5 text-[#12202b]">
              IRS Team
            </span>
            <span className="text-[11px] font-semibold leading-[14px] text-[#6b7a8a]">
              Custodian Portal
            </span>
          </div>
        </div>

        {/* Tabs */}
        <nav
          aria-label="Main"
          className="col-span-2 row-start-2 mb-3 flex h-[46px] w-full items-center gap-1 rounded-full bg-[#f4f7f6] p-1 sm:mx-auto sm:max-w-[420px] lg:m-0 lg:w-auto lg:max-w-none lg:shrink-0"
        >
          {NAV_TABS.map(({ label, href, icon: Icon }) => {
            // Also stays selected on sub-pages, e.g. /history/123
            const isActive =
              pathname === href || Boolean(pathname?.startsWith(`${href}/`));

            return (
              <Link
                key={href}
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={`flex h-[38px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full px-2 text-sm font-bold leading-5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#12202b] lg:flex-none lg:px-[18px] ${
                  isActive
                    ? "bg-[#007cba] text-white"
                    : "text-[#6b7a8a] hover:text-[#12202b]"
                }`}
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                {label}
              </Link>
            );
          })}
        </nav>

        {/* User + Sign out */}
        <div className="flex min-w-0 items-center justify-end gap-2 sm:gap-3">
          {name && (
            <div
              title={name}
              className="flex h-11 min-w-0 items-center gap-2.5 rounded-full sm:bg-[#f4f7f6] sm:pl-[5px] sm:pr-[15px]"
            >
              <span
                aria-hidden
                className="grid size-9 shrink-0 place-items-center rounded-full bg-[#1e8fe1] text-[13px] font-bold text-white sm:size-8"
              >
                {initial}
              </span>
              {/* Visually hidden on phones, still read by screen readers */}
              <span className="sr-only text-[13px] font-bold text-[#12202b] sm:not-sr-only sm:truncate">
                {name}
              </span>
            </div>
          )}

          {/* "!" makes these win over ActionButton's own default styles */}
          <ActionButton
            type="button"
            onClick={handleSignOut}
            label={
              <span className="flex items-center justify-center gap-2">
                <FiLogOut className="size-4 shrink-0 stroke-[2.5]" aria-hidden />
                <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
                  Sign out
                </span>
              </span>
            }
            className="!flex !size-11 !shrink-0 !cursor-pointer !items-center !justify-center !rounded-full !border !border-solid !border-[#e8edf0] !bg-white !bg-none !p-0 !text-sm !font-bold !text-[#12202b] !shadow-none hover:!bg-[#f4f7f6] sm:!w-[121px]"
          />
        </div>
      </div>
    </header>
  );
}