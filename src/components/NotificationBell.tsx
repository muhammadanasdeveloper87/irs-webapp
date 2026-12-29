"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import { FiBell, FiCheck, FiCheckCircle } from "react-icons/fi";
import { io } from "socket.io-client";
import { apiClient, getApiBaseUrl } from "@/services/auth.service";
import type { AuthUser } from "@/utils/authSession";

interface NotificationRecord {
  id: string;
  type: "LEAK_REPORTED" | "JOB_COMPLETED" | "JOB_CLAIMED" | string;
  title: string;
  message: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

function formatNotificationDate(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Just now";
  return date.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export default function NotificationBell({ dark = false }: { dark?: boolean }) {
  const router = useRouter();
  const user = useSelector((state: { auth: { user: AuthUser | null } }) => state.auth.user);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const seenIds = useRef<Set<string>>(new Set());

  const loadNotifications = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const response = await apiClient.get<{ data: NotificationRecord[]; unreadCount: number }>("/notifications?limit=10");
      const rows = response.data.data ?? [];
      seenIds.current = new Set(rows.map((item) => item.id));
      setNotifications(rows);
      setUnreadCount(response.data.unreadCount ?? 0);
    } catch {
      // Live updates remain connected; a temporary history request failure is non-fatal.
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) {
      setNotifications([]);
      setUnreadCount(0);
      seenIds.current.clear();
      return;
    }

    void loadNotifications();
    const apiUrl = new URL(getApiBaseUrl(), window.location.origin);
    const socket = io(`${apiUrl.protocol}//${apiUrl.host}/notifications`, {
      path: `${apiUrl.pathname.replace(/\/$/, "")}/socket.io`,
      withCredentials: true,
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
    });

    socket.on("connect", () => { void loadNotifications(); });
    socket.on("disconnect", (reason) => {
      if (reason === "io server disconnect") {
        void apiClient.get("/auth/me").then(() => socket.connect()).catch(() => {
          // A revoked or expired refresh session must not reconnect.
        });
      }
    });
    socket.on("notification:new", (notification: NotificationRecord) => {
      if (!notification?.id || seenIds.current.has(notification.id)) return;
      seenIds.current.add(notification.id);
      setNotifications((current) => [notification, ...current].slice(0, 10));
      if (!notification.readAt) setUnreadCount((count) => count + 1);
    });

    return () => { socket.removeAllListeners(); socket.disconnect(); };
  }, [user?.id, loadNotifications]);

  const markRead = async (notification: NotificationRecord) => {
    if (!notification.readAt) {
      try {
        await apiClient.patch(`/notifications/${encodeURIComponent(notification.id)}/read`);
        const readAt = new Date().toISOString();
        setNotifications((current) => current.map((item) => item.id === notification.id ? { ...item, readAt } : item));
        setUnreadCount((count) => Math.max(0, count - 1));
      } catch {
        // Navigation can still proceed even if the read receipt is temporarily unavailable.
      }
    }
    setOpen(false);
    if (notification.link) router.push(notification.link);
  };

  const markAllRead = async () => {
    try {
      await apiClient.patch("/notifications/read-all");
      const readAt = new Date().toISOString();
      setNotifications((current) => current.map((item) => ({ ...item, readAt: item.readAt || readAt })));
      setUnreadCount(0);
    } catch {
      // Keep the current unread state if the server cannot save the read receipt.
    }
  };

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => { setOpen((value) => !value); if (!open) void loadNotifications(); }}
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
