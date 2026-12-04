"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
import { Avatar } from "@/components/Avatar";
import { useJobs } from "@/context/JobsContext";
import { TbClipboardText } from "react-icons/tb";

type JobType = "Leak" | "Roofing PM" | "HVAC PM" | "Custom";

interface QuickCreateInputs {
  type: "Leak" | "Roofing PM" | "HVAC PM" | "Custom";
  location: string;
  client: string;
  description: string;
}

export default function DashboardPage() {
  const router = useRouter();
  const { jobs, setJobs, showNotification } = useJobs();
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedType, setSelectedType] = useState<JobType | undefined>(undefined);

  // Single place that opens/closes the modal. Closing also clears the selected
  // type, so the header "Quick create" button opens the form with the type tabs.
  const handleModalOpenChange = (open: boolean) => {
    setCreateOpen(open);
    if (!open) setSelectedType(undefined);
  };

  const openWithType = (type: JobType) => {
    if (type === "Custom") {
    } else {
      setSelectedType(type);
    }
    setCreateOpen(true);
  };

  return (
    <div className="mx-auto min-w-0 max-w-[1400px] p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500 font-medium">
            Good morning, Mikey · Thursday, Nov 12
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

      {/* 4 Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* All clients */}
        <Card padding="p-5" className="hover:shadow-md transition-shadow">
          <div className="flex items-center gap-3 mb-4">
            <div className="size-10 rounded-2xl bg-sky-50 text-[#0ea5e9] flex items-center justify-center">
              <HiOutlineUserGroup className="size-5" />
            </div>
            <span className="text-sm font-semibold text-slate-600">All clients</span>
          </div>
          <div className="flex items-baseline gap-3 mb-4">
            <span className="text-3xl font-extrabold text-slate-900">22</span>
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
              +2 this month
            </span>
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-slate-500 font-medium">
              <span>Goal · 25 clients</span>
              <span className="font-bold text-slate-700">88%</span>
            </div>
            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-[#0ea5e9] rounded-full" style={{ width: "88%" }} />
            </div>
          </div>
        </Card>

        {/* Open jobs */}
        <Card padding="p-5" className="hover:shadow-md transition-shadow">
          <div className="flex items-center gap-3 mb-4">
            <div className="size-10 rounded-2xl bg-sky-50 text-[#0ea5e9] flex items-center justify-center">
              <HiOutlineBriefcase className="size-5" />
            </div>
            <span className="text-sm font-semibold text-slate-600">Open jobs</span>
          </div>
          <div className="flex items-baseline gap-3 mb-4">
            <span className="text-3xl font-extrabold text-slate-900">48</span>
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700">
              12 due today
            </span>
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-slate-500 font-medium">
              <span>Due today</span>
              <span className="font-bold text-slate-700">25%</span>
            </div>
            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-[#0ea5e9] rounded-full" style={{ width: "25%" }} />
            </div>
          </div>
        </Card>

        {/* Needs approval */}
        <Card padding="p-5" className="hover:shadow-md transition-shadow">
          <div className="flex items-center gap-3 mb-4">
            <div className="size-10 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center">
              <HiOutlineExclamationTriangle className="size-5" />
            </div>
            <span className="text-sm font-semibold text-slate-600">Needs approval</span>
          </div>
          <div className="flex items-baseline gap-3 mb-4">
            <span className="text-3xl font-extrabold text-slate-900">3</span>
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-600">
              Oldest 2 days
            </span>
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-slate-500 font-medium">
              <span>Oldest vs 3–day SLA</span>
              <span className="font-bold text-slate-700">67%</span>
            </div>
            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-rose-500 rounded-full" style={{ width: "67%" }} />
            </div>
          </div>
        </Card>

        {/* Completed this week */}
        <Card padding="p-5" className="hover:shadow-md transition-shadow">
          <div className="flex items-center gap-3 mb-4">
            <div className="size-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <HiOutlineCheckCircle className="size-5" />
            </div>
            <span className="text-sm font-semibold text-slate-600">Completed this week</span>
          </div>
          <div className="flex items-baseline gap-3 mb-4">
            <span className="text-3xl font-extrabold text-slate-900">31</span>
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
              +18% vs last week
            </span>
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-slate-500 font-medium">
              <span>Weekly goal · 40 jobs</span>
              <span className="font-bold text-slate-700">78%</span>
            </div>
            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-500 rounded-full" style={{ width: "78%" }} />
            </div>
          </div>
        </Card>
      </div>

      {/* Middle Row: Charts & Lists */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column (Jobs this week + Recent activity) */}
        <div className="space-y-6 lg:col-span-7 xl:col-span-8">
          {/* Jobs this week Chart Card */}
          <Card padding="p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
              <div>
                <h2 className="text-base font-bold text-slate-900">Jobs this week</h2>
                <p className="text-xs text-slate-500 font-medium">Created vs completed</p>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-[#0ea5e9]" />
                  Created
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-[#0d1726]" />
                  Completed
                </span>
                <div className="inline-flex items-center gap-1.5 border border-slate-200 rounded-xl px-3 py-1.5 text-slate-700 bg-white">
                  <HiOutlineCalendar className="size-3.5 text-slate-400" />
                  <span>This week</span>
                  <HiChevronDown className="size-3 text-slate-400" />
                </div>
              </div>
            </div>

            <div className="flex items-baseline gap-3 mb-6">
              <span className="text-3xl font-extrabold text-slate-900">31</span>
              <span className="text-sm font-semibold text-slate-600">completed</span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
                +18%
              </span>
            </div>

            {/* Custom Bar Chart matching Screenshot 31 */}
            <div className="grid grid-cols-7 gap-2 sm:gap-4 h-52 items-end pt-8 pb-2">
              {[
                { day: "Mon", created: 35, completed: 25 },
                { day: "Tue", created: 55, completed: 35 },
                { day: "Wed", created: 30, completed: 38 },
                { day: "Thu", created: 75, completed: 48, active: true, label: "12 · 7" },
                { day: "Fri", created: 48, completed: 42 },
                { day: "Sat", created: 20, completed: 15 },
                { day: "Sun", created: 15, completed: 8 },
              ].map((bar, i) => (
                <div
                  key={i}
                  className={`flex flex-col items-center justify-end h-full gap-2 relative rounded-2xl p-1.5 transition-colors ${bar.active ? "bg-slate-50/90" : ""
                    }`}
                >
                  {bar.label && (
                    <div className="absolute -top-3 px-2 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-bold shadow-md whitespace-nowrap">
                      {bar.label}
                    </div>
                  )}
                  <div className="w-full flex items-end justify-center gap-1.5 h-36">
                    <div
                      className="w-3 sm:w-4 bg-[#0ea5e9] rounded-full transition-all duration-300"
                      style={{ height: `${bar.created}%` }}
                    />
                    <div
                      className="w-3 sm:w-4 bg-[#0d1726] rounded-full transition-all duration-300"
                      style={{ height: `${bar.completed}%` }}
                    />
                  </div>
                  <span className="text-xs font-semibold text-slate-500">
                    {bar.day}
                  </span>
                </div>
              ))}
            </div>
          </Card>

          {/* Recent activity Card */}
          <Card padding="p-6">
            <h2 className="text-base font-bold text-slate-900 mb-4">Recent activity</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="py-3 px-2">RECENT ACTIVITY</th>
                    <th className="py-3 px-2">JOB</th>
                    <th className="py-3 px-2 text-right">WHEN</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  <tr className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-2 text-slate-800">
                      Dana Kim moved <Link href="/jobs/L-00147" className="font-semibold text-slate-900 hover:text-[#0ea5e9]">L-00147</Link> to In Progress
                    </td>
                    <td className="py-3.5 px-2">
                      <Badge variant="type">Leak</Badge>
                    </td>
                    <td className="py-3.5 px-2 text-right text-xs text-slate-500">
                      11:20 AM
                    </td>
                  </tr>
                  <tr className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-2 text-slate-800">
                      Jordan Ruiz started <Link href="/jobs/RPM-00112" className="font-semibold text-slate-900 hover:text-[#0ea5e9]">RPM-00112</Link>
                    </td>
                    <td className="py-3.5 px-2">
                      <Badge variant="type">Roofing PM</Badge>
                    </td>
                    <td className="py-3.5 px-2 text-right text-xs text-slate-500">
                      9:40 AM
                    </td>
                  </tr>
                  <tr className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-2 text-slate-800">
                      Alex Morgan completed <Link href="/jobs/HPM-00089" className="font-semibold text-slate-900 hover:text-[#0ea5e9]">HPM-00089</Link>
                    </td>
                    <td className="py-3.5 px-2">
                      <Badge variant="type">HVAC PM</Badge>
                    </td>
                    <td className="py-3.5 px-2 text-right text-xs text-slate-500">
                      Yesterday
                    </td>
                  </tr>
                  <tr className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-2 text-slate-800">
                      Maria Lopez reported <Link href="/jobs/L-00152" className="font-semibold text-slate-900 hover:text-[#0ea5e9]">L-00152</Link>
                    </td>
                    <td className="py-3.5 px-2">
                      <Badge variant="type">Leak</Badge>
                    </td>
                    <td className="py-3.5 px-2 text-right text-xs text-slate-500">
                      Yesterday
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        {/* Right Column (Needs approval + Quick create tiles) */}
        <div className="space-y-6 lg:col-span-5 xl:col-span-4">
          {/* Needs approval Card */}
          <Card padding="p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-slate-900">Needs approval</h2>
              <Link
                href="/jobs"
                className="text-xs font-semibold text-[#0ea5e9] hover:underline"
              >
                View all
              </Link>
            </div>

            <div className="space-y-3">
              {[
                { ref: "L-00139", type: "Leak", desc: "Dana flagged: ceiling joists rotted", time: "2 days" },
                { ref: "RPM-00098", type: "Roofing PM", desc: "Membrane blistering across section", time: "6 hr" },
                { ref: "L-00151", type: "Leak", desc: "Additional drain repair needed", time: "1 hr" },
                { ref: "L-00151", type: "Leak", desc: "Additional drain repair needed", time: "1 hr" },
                { ref: "L-00151", type: "Leak", desc: "Additional drain repair needed", time: "1 hr" },
              ].map((item, idx) => (
                <Link
                  key={idx}
                  href={`/jobs/${item.ref}`}
                  className="block rounded-2xl bg-slate-50/80 hover:bg-slate-100/80 p-3.5 transition-colors border border-slate-100"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-bold text-xs text-slate-900">
                        {item.ref} · {item.type}
                      </span>
                      <p className="mt-1 text-xs text-slate-500 font-medium">
                        {item.desc}
                      </p>
                    </div>
                    <span className="shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-600">
                      {item.time}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </Card>

          {/* Quick Create Card with 4 tap tiles */}
          <Card padding="p-6">
            <h2 className="text-base font-bold text-slate-900 mb-1">Quick create</h2>
            <p className="text-xs text-slate-500 font-medium mb-4">
              Start a new job in one tap
            </p>

            <div className="grid grid-cols-2 gap-3">
              {[
                { label: "Leak", icon: <IoWaterOutline className="size-5 text-[#0ea5e9]" />, type: "Leak" as const, bg: "bg-sky-50/70 hover:bg-sky-100/70" },
                { label: "Roofing PM", icon: <IoHomeOutline className="size-5 text-[#0ea5e9]" />, type: "Roofing PM" as const, bg: "bg-sky-50/70 hover:bg-sky-100/70" },
                { label: "HVAC PM", icon: <IoSnowOutline className="size-5 text-[#0ea5e9]" />, type: "HVAC PM" as const, bg: "bg-sky-50/70 hover:bg-sky-100/70" },
                { label: "Custom", icon: <IoConstructOutline className="size-5 text-slate-600" />, type: "Custom" as const, bg: "bg-slate-100/70 hover:bg-slate-200/70" },
              ].map((tile, i) => (
                <button
                  key={i}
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

      {/* Bottom Row: Team Workload Card */}
      <Card padding="p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
          <div>
            <h2 className="text-base font-bold text-slate-900">Team workload</h2>
            <p className="text-xs text-slate-500 font-medium">14 active jobs across 3 members</p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200/60 self-start sm:self-auto">
            <span>📈</span> Capacity 8 jobs each
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {/* Alex Morgan */}
          <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 space-y-3">
            <div className="flex items-center gap-3">
              <Avatar name="Alex Morgan" initials="AM" color="brand" />
              <div>
                <h4 className="font-bold text-sm text-slate-900 leading-tight">Alex Morgan</h4>
                <p className="text-xs text-slate-500">6 of 8 jobs</p>
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-slate-500 font-medium">
                <span>Workload</span>
                <span className="font-bold text-slate-700">75%</span>
              </div>
              <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                <div className="h-full bg-[#0ea5e9] rounded-full" style={{ width: "75%" }} />
              </div>
            </div>
          </div>

          {/* Dana Kim */}
          <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 space-y-3">
            <div className="flex items-center gap-3">
              <Avatar name="Dana Kim" initials="DK" color="violet" />
              <div>
                <h4 className="font-bold text-sm text-slate-900 leading-tight">Dana Kim</h4>
                <p className="text-xs text-slate-500">5 of 8 jobs</p>
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-slate-500 font-medium">
                <span>Workload</span>
                <span className="font-bold text-slate-700">63%</span>
              </div>
              <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                <div className="h-full bg-[#6D4AE8] rounded-full" style={{ width: "63%" }} />
              </div>
            </div>
          </div>

          {/* Jordan Ruiz */}
          <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 space-y-3">
            <div className="flex items-center gap-3">
              <Avatar name="Jordan Ruiz" initials="JR" color="amber" />
              <div>
                <h4 className="font-bold text-sm text-slate-900 leading-tight">Jordan Ruiz</h4>
                <p className="text-xs text-slate-500">3 of 8 jobs</p>
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-slate-500 font-medium">
                <span>Workload</span>
                <span className="font-bold text-slate-700">38%</span>
              </div>
              <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                <div className="h-full bg-[#FF7A59] rounded-full" style={{ width: "38%" }} />
              </div>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
