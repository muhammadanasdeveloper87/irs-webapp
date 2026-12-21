"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  HiOutlineUserGroup,
  HiOutlineBriefcase,
  HiOutlineExclamationTriangle,
  HiOutlineCheckCircle,
  HiOutlineCalendar,
  HiChevronDown,
} from "react-icons/hi2";
import { IoWaterOutline, IoHomeOutline, IoSnowOutline, IoConstructOutline } from "react-icons/io5";
import Card from "@/components/card/Card";
import ActionButton from "@/components/actionButton";
import ModalButton from "@/components/modalButton/modalButton";
import JobsForm from "@/components/form-components/JobsForm";
import Badge from "@/components/Badge";
import { useJobs } from "@/context/JobsContext";
import { TbClipboardText } from "react-icons/tb";
import { dashboardApi, getApiErrorMessage, type DashboardSummary } from "@/services/dashboard.service";
import type { JobType } from "@/services/jobs.service";
import { AUTH_SESSION_KEY, parseSessionUser } from "@/utils/authSession";

type QuickCreateType = JobType | "Custom";

const avatarColors = ["brand", "violet", "amber", "emerald", "rose"] as const;

function greetingFor(date: Date): string {
  const hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function initialsFor(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function formatActivityTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const elapsed = Math.max(0, Date.now() - date.getTime());
  const minutes = Math.floor(elapsed / 60_000);
  if (minutes < 60) return `${Math.max(1, minutes)} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export default function DashboardPage() {
  const { jobs, setJobs, showNotification } = useJobs();
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedType, setSelectedType] = useState<JobType | undefined>(undefined);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [userName, setUserName] = useState("");

  const loadSummary = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const result = await dashboardApi.getSummary();
      setSummary(result);
    } catch (requestError) {
      setSummary(null);
      setError(getApiErrorMessage(requestError));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    try {
      const sessionUser = parseSessionUser(window.sessionStorage.getItem(AUTH_SESSION_KEY));
      if (sessionUser?.name) setUserName(sessionUser.name);
    } catch {
      // The authenticated API response still supplies the display name.
    }
    void loadSummary();
  }, [loadSummary]);

  // Closing Quick Create triggers a quiet refresh. JobsForm closes the modal
  // only after jobsApi.create succeeds (or when the user cancels), so a newly
  // created job is included without relying on mock JobsContext metrics.
  const handleModalOpenChange = (open: boolean) => {
    setCreateOpen(open);
    if (!open) {
      setSelectedType(undefined);
      void loadSummary(true);
    }
  };

  const openWithType = (type: QuickCreateType) => {
    setSelectedType(type === "Custom" ? undefined : type);
    setCreateOpen(true);
  };

  const now = new Date();
  const dateLabel = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
  }).format(now);
  const displayName = userName || summary?.user.name || "Admin";

  if (loading && !summary) {
    return (
      <div className="mx-auto min-w-0 max-w-[1400px] p-4 sm:p-6 lg:p-8 space-y-6" role="status">
        <div className="h-14 w-72 rounded-2xl bg-slate-100 animate-pulse" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="h-36 rounded-2xl bg-white border border-slate-100 animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-80 rounded-2xl bg-white border border-slate-100 animate-pulse lg:col-span-8" />
          <div className="h-80 rounded-2xl bg-white border border-slate-100 animate-pulse lg:col-span-4" />
        </div>
        <p className="text-sm text-slate-500">Loading live dashboard data…</p>
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="mx-auto min-w-0 max-w-[1400px] p-4 sm:p-6 lg:p-8">
        <Card padding="p-8" className="text-center">
          <h1 className="text-xl font-bold text-slate-900">Dashboard data unavailable</h1>
          <p className="mt-2 text-sm text-slate-500">{error || "The dashboard summary could not be loaded."}</p>
          <div className="mt-5 flex justify-center">
            <button
              type="button"
              onClick={() => void loadSummary()}
              className="rounded-xl bg-[#0ea5e9] px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-600"
            >
              Retry
            </button>
          </div>
        </Card>
      </div>
    );
  }

  const maxBarValue = Math.max(
    1,
    ...summary.weeklyJobs.map((day) => Math.max(day.created, day.completed)),
  );
  const todayKey = new Date().toISOString().slice(0, 10);

  return (
    <div className="mx-auto min-w-0 max-w-[1400px] p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500 font-medium">
            {greetingFor(now)}, {displayName} · {dateLabel}
          </p>
        </div>

        <ModalButton
          open={createOpen}
          setOpen={handleModalOpenChange}
          title="Quick Create Job"
          trigger={
            <ActionButton
              icon={<TbClipboardText className="size-6" />}
              label="Create"
              className="shadow-md"
            />
          }
        >
          <JobsForm
            key={selectedType ?? "all-types"}
            initialType={selectedType}
            jobs={jobs}
            setJobs={setJobs}
            showNotification={showNotification}
            setCreateOpen={handleModalOpenChange}
          />
        </ModalButton>
      </div>

      {error && (
        <div className="flex flex-col gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 sm:flex-row sm:items-center sm:justify-between">
          <span>Dashboard refresh failed: {error}</span>
          <button type="button" onClick={() => void loadSummary(true)} className="font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {/* Live KPI cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card padding="p-5" className="hover:shadow-md transition-shadow">
          <div className="flex items-center gap-3 mb-4">
            <div className="size-10 rounded-2xl bg-sky-50 text-[#0ea5e9] flex items-center justify-center">
              <HiOutlineUserGroup className="size-5" />
            </div>
            <span className="text-sm font-semibold text-slate-600">Active clients</span>
          </div>
          <div className="text-3xl font-extrabold text-slate-900 tabular-nums">{summary.clients.activeCount}</div>
          <p className="mt-2 text-xs font-medium text-slate-500">
            {summary.clients.newThisMonth} new this month
          </p>
        </Card>

        <Card padding="p-5" className="hover:shadow-md transition-shadow">
          <div className="flex items-center gap-3 mb-4">
            <div className="size-10 rounded-2xl bg-sky-50 text-[#0ea5e9] flex items-center justify-center">
              <HiOutlineBriefcase className="size-5" />
            </div>
            <span className="text-sm font-semibold text-slate-600">Open jobs</span>
          </div>
          <div className="text-3xl font-extrabold text-slate-900 tabular-nums">{summary.jobs.openCount}</div>
          <p className="mt-2 text-xs font-medium text-slate-500">Non-archived jobs not marked completed</p>
        </Card>

        <Card padding="p-5" className="hover:shadow-md transition-shadow">
          <div className="flex items-center gap-3 mb-4">
            <div className="size-10 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center">
              <HiOutlineExclamationTriangle className="size-5" />
            </div>
            <span className="text-sm font-semibold text-slate-600">Needs approval</span>
          </div>
          <div className="text-3xl font-extrabold text-slate-900 tabular-nums">{summary.approvals.count}</div>
          <p className="mt-2 text-xs font-medium text-slate-500">
            {summary.approvals.oldestWaiting
              ? `Oldest waiting ${summary.approvals.oldestWaiting.label}`
              : "No pending approvals"}
          </p>
        </Card>

        <Card padding="p-5" className="hover:shadow-md transition-shadow">
          <div className="flex items-center gap-3 mb-4">
            <div className="size-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <HiOutlineCheckCircle className="size-5" />
            </div>
            <span className="text-sm font-semibold text-slate-600">Completed this week</span>
          </div>
          <div className="text-3xl font-extrabold text-slate-900 tabular-nums">{summary.jobs.completedThisWeek}</div>
          <p className="mt-2 text-xs font-medium text-slate-500">From Monday through Sunday (UTC)</p>
        </Card>
      </div>

      {/* Charts and live lists */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7 xl:col-span-8">
          {/* Jobs this week */}
          <Card padding="p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
              <div>
                <h2 className="text-base font-bold text-slate-900">Jobs this week</h2>
                <p className="text-xs text-slate-500 font-medium">Created vs completed · Monday to Sunday</p>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-[#0ea5e9]" /> Created
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-[#0d1726]" /> Completed
                </span>
                <div className="inline-flex items-center gap-1.5 border border-slate-200 rounded-xl px-3 py-1.5 text-slate-700 bg-white">
                  <HiOutlineCalendar className="size-3.5 text-slate-400" />
                  <span>This week</span>
                  <HiChevronDown className="size-3 text-slate-400" />
                </div>
              </div>
            </div>

            <div className="flex items-baseline gap-3 mb-6">
              <span className="text-3xl font-extrabold text-slate-900 tabular-nums">{summary.jobs.completedThisWeek}</span>
              <span className="text-sm font-semibold text-slate-600">completed this week</span>
              {refreshing && <span className="text-xs text-slate-400">Refreshing…</span>}
            </div>

            <div className="grid grid-cols-7 gap-2 sm:gap-4 h-52 items-end pt-8 pb-2">
              {summary.weeklyJobs.map((bar) => (
                <div
                  key={bar.date}
                  className={`flex flex-col items-center justify-end h-full gap-2 relative rounded-2xl p-1.5 transition-colors ${bar.date === todayKey ? "bg-slate-50/90" : ""}`}
                  title={`${bar.label}: ${bar.created} created, ${bar.completed} completed`}
                >
                  <div className="w-full flex items-end justify-center gap-1.5 h-36">
                    <div
                      className="w-3 sm:w-4 bg-[#0ea5e9] rounded-full transition-all duration-300"
                      style={{ height: `${bar.created === 0 ? 0 : Math.max(2, (bar.created / maxBarValue) * 100)}%` }}
                    />
                    <div
                      className="w-3 sm:w-4 bg-[#0d1726] rounded-full transition-all duration-300"
                      style={{ height: `${bar.completed === 0 ? 0 : Math.max(2, (bar.completed / maxBarValue) * 100)}%` }}
                    />
                  </div>
                  <span className="text-xs font-semibold text-slate-500">{bar.label}</span>
                  <span className="text-[10px] text-slate-400 tabular-nums">{bar.created} / {bar.completed}</span>
                </div>
              ))}
            </div>
          </Card>

          {/* Recent activity */}
          <Card padding="p-6">
            <h2 className="text-base font-bold text-slate-900 mb-4">Recent activity</h2>
            {summary.recentActivity.length === 0 ? (
              <p className="rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
                No job activity has been recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      <th className="py-3 px-2">Recent activity</th>
                      <th className="py-3 px-2">Job</th>
                      <th className="py-3 px-2 text-right">When</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {summary.recentActivity.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3.5 px-2 text-slate-800">
                          <span className="font-semibold text-slate-900">{item.author}</span>
                          <span className="text-slate-600"> · {item.description}</span>
                        </td>
                        <td className="py-3.5 px-2">
                          <div className="flex flex-col items-start gap-1">
                            <Link href={`/jobs/${encodeURIComponent(item.reference)}`} className="font-semibold text-slate-900 hover:text-[#0ea5e9]">
                              {item.reference}
                            </Link>
                            <Badge variant="type">{item.type}</Badge>
                          </div>
                        </td>
                        <td className="py-3.5 px-2 text-right text-xs text-slate-500 whitespace-nowrap">
                          {formatActivityTime(item.timestamp)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-5 xl:col-span-4">
          {/* Needs approval */}
          <Card padding="p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">Needs approval</h2>
                <p className="mt-1 text-xs text-slate-500">{summary.approvals.count} pending records</p>
              </div>
              <Link href="/approvals" className="text-xs font-semibold text-[#0ea5e9] hover:underline">
                View all
              </Link>
            </div>

            {summary.approvals.items.length === 0 ? (
              <p className="rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
                No jobs are waiting for approval.
              </p>
            ) : (
              <div className="space-y-3">
                {summary.approvals.items.map((item) => (
                  <Link
                    key={item.reference}
                    href={`/jobs/${encodeURIComponent(item.reference)}`}
                    className="block rounded-2xl bg-slate-50/80 hover:bg-slate-100/80 p-3.5 transition-colors border border-slate-100"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-bold text-xs text-slate-900">
                          {item.reference} · {item.type}
                        </span>
                        <p className="mt-1 text-xs text-slate-500 font-medium line-clamp-2">{item.description}</p>
                      </div>
                      <span className="shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-600">
                        {item.waitingLabel}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </Card>

          {/* Quick create */}
          <Card padding="p-6">
            <h2 className="text-base font-bold text-slate-900 mb-1">Quick create</h2>
            <p className="text-xs text-slate-500 font-medium mb-4">Start a new job in one tap</p>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: "Leak", icon: <IoWaterOutline className="size-5 text-[#0ea5e9]" />, type: "Leak" as const, bg: "bg-sky-50/70 hover:bg-sky-100/70" },
                { label: "Roofing PM", icon: <IoHomeOutline className="size-5 text-[#0ea5e9]" />, type: "Roofing PM" as const, bg: "bg-sky-50/70 hover:bg-sky-100/70" },
                { label: "HVAC PM", icon: <IoSnowOutline className="size-5 text-[#0ea5e9]" />, type: "HVAC PM" as const, bg: "bg-sky-50/70 hover:bg-sky-100/70" },
                { label: "Custom", icon: <IoConstructOutline className="size-5 text-slate-600" />, type: "Custom" as const, bg: "bg-slate-100/70 hover:bg-slate-200/70" },
              ].map((tile) => (
                <button
                  key={tile.label}
                  type="button"
                  onClick={() => openWithType(tile.type)}
                  className={`flex items-center gap-3 p-4 rounded-2xl font-bold text-sm text-slate-800 transition-colors cursor-pointer text-left ${tile.bg}`}
                >
                  <span className="shrink-0">{tile.icon}</span>
                  <span>{tile.label}</span>
                </button>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* Live technician workload */}
      <Card padding="p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
          <div>
            <h2 className="text-base font-bold text-slate-900">Team workload</h2>
            <p className="text-xs text-slate-500 font-medium">
              Active technicians and their directly assigned open jobs
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200/60 self-start sm:self-auto">
            {summary.technicians.length} active technicians
          </span>
        </div>

        {summary.technicians.length === 0 ? (
          <p className="rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
            No active technicians are currently registered.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {summary.technicians.map((technician, index) => (
              <div key={technician.id} className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className={`size-10 shrink-0 rounded-full flex items-center justify-center text-xs font-bold ${
                    avatarColors[index % avatarColors.length] === "brand" ? "bg-sky-100 text-sky-700" :
                    avatarColors[index % avatarColors.length] === "violet" ? "bg-violet-100 text-violet-700" :
                    avatarColors[index % avatarColors.length] === "amber" ? "bg-amber-100 text-amber-700" :
                    avatarColors[index % avatarColors.length] === "emerald" ? "bg-emerald-100 text-emerald-700" :
                    "bg-rose-100 text-rose-700"
                  }`}>
                    {initialsFor(technician.name)}
                  </div>
                  <div className="min-w-0">
                    <h4 className="truncate font-bold text-sm text-slate-900">{technician.name}</h4>
                    <p className="text-xs text-slate-500">Direct assignments</p>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <span className="block text-2xl font-extrabold text-slate-900 tabular-nums">{technician.activeJobCount}</span>
                  <span className="text-[11px] font-medium text-slate-500">active jobs</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
