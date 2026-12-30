"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import { FiBell, FiCheck, FiCheckCircle } from "react-icons/fi";
import {
  EMPTY_STATE,
  getNotificationState,
  markAllNotificationsRead,
  markNotificationRead,
  startNotifications,
  subscribeNotificationState,
  type NotificationRecord,
} from "@/services/notification-store";
import type { AuthUser } from "@/utils/authSession";

function formatNotificationDate(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Just now";
  return date.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export default function NotificationBell({ dark = false }: { dark?: boolean }) {
  const router = useRouter();
  const user = useSelector((state: { auth: { user: AuthUser | null } }) => state.auth.user);
  const [open, setOpen] = useState(false);
  const { items: notifications, unreadCount, loading } = useSyncExternalStore(
    subscribeNotificationState,
    getNotificationState,
    () => EMPTY_STATE,
  );

  useEffect(() => {
    if (user?.id) startNotifications(user.id);
  }, [user?.id]);

  const markRead = async (notification: NotificationRecord) => {
    // Navigation proceeds even if the read receipt cannot be saved right now.
    await markNotificationRead(notification.id).catch(() => undefined);
    setOpen(false);
    if (notification.link) router.push(notification.link);
  };

  const markAllRead = async () => {
    // On failure the unread state is simply kept.
    await markAllNotificationsRead().catch(() => undefined);
  };

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((value) => !value)}
        className={`relative grid size-10 place-items-center rounded-full border transition-colors ${dark ? "border-slate-700 bg-slate-800 text-white hover:bg-slate-700" : "border-[#e8edf0] bg-white text-[#263746] hover:bg-[#f4f7f6]"}`}
      >
        <FiBell className="size-[18px]" aria-hidden />
        {unreadCount > 0 && <span className="absolute -right-1 -top-1 flex min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-extrabold leading-[18px] text-white">{unreadCount > 99 ? "99+" : unreadCount}</span>}
      </button>

      {open && (
        <div role="dialog" aria-label="Recent notifications" className="absolute right-0 top-[calc(100%+10px)] z-[100] w-[min(360px,calc(100vw-24px))] overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-[0_18px_50px_rgba(15,23,42,0.18)]">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div><p className="text-sm font-extrabold">Notifications</p><p className="text-[11px] text-slate-500">Your latest activity</p></div>
            <button type="button" onClick={() => void markAllRead()} disabled={unreadCount === 0} className="text-xs font-bold text-sky-700 hover:text-sky-900 disabled:cursor-default disabled:text-slate-300">Mark all read</button>
          </div>
          <div className="max-h-[390px] overflow-y-auto">
            {loading && notifications.length === 0 ? <p className="px-4 py-8 text-center text-sm text-slate-500">Loading notifications…</p> : notifications.length === 0 ? <p className="px-4 py-8 text-center text-sm text-slate-500">You are all caught up.</p> : notifications.map((notification) => (
              <button key={notification.id} type="button" onClick={() => void markRead(notification)} className={`flex w-full gap-3 border-b border-slate-100 px-4 py-3 text-left transition-colors hover:bg-slate-50 ${notification.readAt ? "bg-white" : "bg-sky-50/70"}`}>
                <span className={`mt-1 grid size-8 shrink-0 place-items-center rounded-full ${notification.type === "LEAK_REPORTED" ? "bg-amber-100 text-amber-700" : notification.type === "JOB_COMPLETED" ? "bg-emerald-100 text-emerald-700" : "bg-sky-100 text-sky-700"}`}>
                  {notification.type === "JOB_COMPLETED" ? <FiCheckCircle className="size-4" /> : notification.type === "LEAK_REPORTED" ? <FiBell className="size-4" /> : <FiCheck className="size-4" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-start justify-between gap-2"><span className="text-xs font-extrabold leading-5 text-slate-800">{notification.title}</span>{!notification.readAt && <span className="mt-1 size-2 shrink-0 rounded-full bg-sky-600" />}</span>
                  <span className="mt-0.5 block text-xs leading-5 text-slate-600">{notification.message}</span>
                  <span className="mt-1 block text-[10px] text-slate-400">{formatNotificationDate(notification.createdAt)}</span>
                </span>
              </button>
            ))}
          </div>
          <div className="border-t border-slate-100 px-4 py-2 text-center text-[10px] text-slate-400">Live notifications · Updates appear automatically</div>
        </div>
      )}
    </div>
  );
}
