"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { Plus_Jakarta_Sans } from "next/font/google";
import { FiHome, FiLogOut } from "react-icons/fi";
import ActionButton from "@/client-portal/components/actionButton";
import NotificationBell from "@/components/NotificationBell";
import store from "@/store";
import { logoutUser } from "@/store/reducers/auth-slice";
import { AUTH_SESSION_KEY, type AuthUser } from "@/utils/authSession";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap" });

export interface HeaderNavbarProps {
  userName?: string;
}

export default function HeaderNavbar({ userName }: HeaderNavbarProps) {
  const router = useRouter();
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
      <div className="flex h-16 items-center justify-between gap-3 px-4 sm:h-[72px] sm:px-6 lg:px-10">
        {/* Brand */}
        <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-[#1e8fe1] text-white">
            <FiHome className="size-5" aria-hidden />
          </span>
          <div className="flex flex-col">
            <span className="text-base font-extrabold leading-5 text-[#12202b]">
              IRS Team
            </span>
            <span className="text-[11px] font-semibold leading-[14px] text-[#6b7a8a]">
              Client Dashboard
            </span>
          </div>
        </div>

        {/* User + Sign out */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <NotificationBell />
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