"use client";

import React, { useState } from "react";
import { LuUsers, LuImage } from "react-icons/lu";
import { HiCheck, HiXMark, HiChevronRight } from "react-icons/hi2";
import approvalsData from "@/data/approvals.json";
import { useJobs } from "@/context/JobsContext";
import cn from "@/components/cn";

export interface ApprovalItem {
  id: string;
  reference: string;
  type: string;
  location: string;
  timeBadge: string;
  timeBadgeVariant: string;
  flaggedText: string;
  tag: string;
  details: string;
  images: string[];
  notePlaceholder: string;
  initialNote: string;
}

export default function ApprovalsPage() {
  const jobsContext = useJobs();
  const [approvalsList, setApprovalsList] = useState<ApprovalItem[]>(
    approvalsData.approvals
  );
  const [selectedId, setSelectedId] = useState<string>(
    approvalsData.approvals[0]?.id || "L-00139"
  );
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [selectedStatus, setSelectedStatus] = useState<
    "approved" | "completed" | "declined" | null
  >("approved");

  const selectedJob =
    approvalsList.find((item) => item.id === selectedId) || approvalsList[0];

  const handleNoteChange = (id: string, text: string) => {
    setNotes((prev) => ({ ...prev, [id]: text }));
  };

  const handleSaveAndLeave = () => {
    if (!selectedJob) return;

    const statusLabels: Record<string, string> = {
      approved: "Client approved · In Progress",
      completed: "Completed",
      declined: "Declined · back to original scope",
    };

    const chosenStatus = selectedStatus
      ? statusLabels[selectedStatus]
      : "Client approved · In Progress";

    if (jobsContext?.showNotification) {
      jobsContext.showNotification({
        status: "success",
        title: "Approval Saved",
        message: `${selectedJob.reference} set to ${chosenStatus}.`,
      });
    }

    // Move to next item or keep current
    const currentIndex = approvalsList.findIndex((j) => j.id === selectedId);
    if (approvalsList.length > 1) {
      const nextIndex = (currentIndex + 1) % approvalsList.length;
      setSelectedId(approvalsList[nextIndex].id);
    }
  };

  return (
    <div className="mx-auto min-w-0 max-w-[1400px] p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Top Header */}
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
          Approvals
        </h1>
        <p className="mt-1 text-sm text-slate-500 font-medium">
          Jobs flagged Needs Approval. Discuss with the client by phone, then set the status.
        </p>
      </div>

      {/* Top Metric Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Waiting Card */}
        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm transition-all hover:shadow-md">
          <div className="flex items-center gap-3 mb-4">
            <div className="size-9 rounded-xl bg-orange-50 text-[#d97706] flex items-center justify-center">
              <LuUsers className="size-5" />
            </div>
            <span className="text-sm font-semibold text-slate-500">
              {approvalsData.metrics.waiting.label}
            </span>
          </div>
          <div>
            <span className="text-[40px] font-bold tracking-tight text-slate-900 leading-none">
              {approvalsData.metrics.waiting.count}
            </span>
          </div>
        </div>

        {/* Oldest Card */}
        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm transition-all hover:shadow-md">
          <div className="flex items-center gap-3 mb-4">
            <div className="size-9 rounded-xl bg-sky-50 text-[#0ea5e9] flex items-center justify-center">
              <LuUsers className="size-5" />
            </div>
            <span className="text-sm font-semibold text-slate-500">
              {approvalsData.metrics.oldest.label}
            </span>
          </div>
          <div>
            <span className="text-[40px] font-bold tracking-tight text-slate-900 leading-none">
              {approvalsData.metrics.oldest.count}
            </span>
          </div>
        </div>

        {/* Declined Card */}
        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm transition-all hover:shadow-md sm:col-span-2 lg:col-span-1 col-span-2">
          <div className="flex items-center gap-3 mb-4">
            <div className="size-9 rounded-xl bg-rose-50 text-[#f43f5e] flex items-center justify-center">
              <LuUsers className="size-5" />
            </div>
            <span className="text-sm font-semibold text-slate-500">
              {approvalsData.metrics.declined.label}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[40px] font-bold tracking-tight text-slate-900 leading-none">
              {approvalsData.metrics.declined.count}
            </span>
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-500">
              {approvalsData.metrics.declined.badge}
            </span>
          </div>
        </div>
      </div>

      {/* Main Content: Left List + Right Detail View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Pending Approval Jobs List */}
        <div className="lg:col-span-6 space-y-4">
          {approvalsList.map((item) => {
            const isSelected = item.id === selectedId;
            return (
              <div
                key={item.id}
                onClick={() => setSelectedId(item.id)}
                className={cn(
                  "rounded-2xl p-5 bg-white transition-all cursor-pointer select-none",
                  isSelected
                    ? "border-2 border-[#38bdf8] shadow-sm"
                    : "border border-slate-200/80 hover:border-slate-300 shadow-sm"
                )}
              >
                {/* Header Row */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="text-[#0ea5e9] shrink-0 mt-0.5">
                      <svg
                        className="size-5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
                      </svg>
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-slate-900 text-sm sm:text-base leading-snug">
                        {item.reference} · {item.type}
                      </h3>
                      <p className="text-xs text-slate-400 font-medium mt-0.5 truncate">
                        {item.location}
                      </p>
                    </div>
                  </div>

                  {/* Right Time Badge */}
                  <span
                    className={cn(
                      "shrink-0 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold",
                      item.timeBadgeVariant === "rose"
                        ? "bg-rose-50 text-rose-500"
                        : "bg-amber-50 text-amber-600"
                    )}
                  >
                    {item.timeBadge}
                  </span>
                </div>

                {/* Flagged Comment Box */}
                <div className="mt-3.5 rounded-xl bg-slate-50/80 p-3 border border-slate-100/80">
                  <p className="text-xs sm:text-[13px] text-slate-600 font-normal leading-relaxed">
                    {item.flaggedText}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Column: Selected Job Detail & Action View */}
        {selectedJob && (
          <div className="lg:col-span-6 rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-7 shadow-sm">
            {/* Header */}
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="text-xl font-bold text-slate-900 leading-snug">
                  {selectedJob.reference} · {selectedJob.type}
                </h2>
                <p className="text-xs text-slate-400 font-medium mt-1">
                  {selectedJob.location}
                </p>
              </div>
              <span className="shrink-0 inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[#fef3c7] text-[#b45309] border border-amber-200/50">
                {selectedJob.tag}
              </span>
            </div>

            {/* Description */}
            <p className="mt-4 text-sm text-slate-600 leading-relaxed font-normal">
              {selectedJob.details}
            </p>

            {/* Images Grid */}
            <div className="grid grid-cols-3 gap-3.5 my-5">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="aspect-4/3 rounded-2xl bg-[#dff1fd] flex items-center justify-center border border-sky-100 transition-colors hover:bg-sky-100"
                >
                  <LuImage className="size-6 sm:size-7 text-[#38bdf8]" />
                </div>
              ))}
            </div>

            {/* Optional note */}
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                Optional note
              </label>
              <textarea
                rows={3}
                value={notes[selectedJob.id] ?? ""}
                onChange={(e) =>
                  handleNoteChange(selectedJob.id, e.target.value)
                }
                placeholder={selectedJob.notePlaceholder}
                className="w-full rounded-2xl bg-[#f4f7fb] border border-transparent focus:border-[#38bdf8] focus:bg-white focus:outline-none p-3.5 text-sm text-slate-700 placeholder:text-slate-400 transition-all resize-none min-h-[72px]"
              />
            </div>

            {/* Set status */}
            <div className="mt-6">
              <span className="block text-sm font-bold text-slate-900 mb-3">
                Set status
              </span>
              <div className="space-y-2.5">
                {/* 1. Client approved · In Progress */}
                <button
                  type="button"
                  onClick={() => setSelectedStatus("approved")}
                  className={cn(
                    "w-full flex items-center justify-between p-3.5 sm:p-4 rounded-2xl transition-all cursor-pointer text-left border",
                    selectedStatus === "approved"
                      ? "bg-[#fef3c7] border-amber-300 ring-2 ring-amber-400/30 shadow-xs"
                      : "bg-[#fef3c7]/70 hover:bg-[#fef3c7] border-amber-200/60"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div className="size-6 rounded-full bg-[#f59e0b] text-white flex items-center justify-center shrink-0">
                      <HiCheck className="size-4 stroke-[2.5]" />
                    </div>
                    <span className="text-sm font-semibold text-[#92400e]">
                      Client approved · In Progress
                    </span>
                  </div>
                  <HiChevronRight className="size-4 text-[#b45309]/70 shrink-0" />
                </button>

                {/* 2. Completed */}
                <button
                  type="button"
                  onClick={() => setSelectedStatus("completed")}
                  className={cn(
                    "w-full flex items-center justify-between p-3.5 sm:p-4 rounded-2xl transition-all cursor-pointer text-left border",
                    selectedStatus === "completed"
                      ? "bg-[#dcfce7] border-emerald-300 ring-2 ring-emerald-400/30 shadow-xs"
                      : "bg-[#dcfce7]/70 hover:bg-[#dcfce7] border-emerald-200/60"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div className="size-6 rounded-full bg-[#10b981] text-white flex items-center justify-center shrink-0">
                      <HiCheck className="size-4 stroke-[2.5]" />
                    </div>
                    <span className="text-sm font-semibold text-[#065f46]">
                      Completed
                    </span>
                  </div>
                  <HiChevronRight className="size-4 text-[#047857]/70 shrink-0" />
                </button>

                {/* 3. Declined · back to original scope */}
                <button
                  type="button"
                  onClick={() => setSelectedStatus("declined")}
                  className={cn(
                    "w-full flex items-center justify-between p-3.5 sm:p-4 rounded-2xl transition-all cursor-pointer text-left border",
                    selectedStatus === "declined"
                      ? "bg-[#fee2e2] border-rose-300 ring-2 ring-rose-400/30 shadow-xs"
                      : "bg-[#fee2e2]/70 hover:bg-[#fee2e2] border-rose-200/60"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div className="size-6 rounded-full bg-[#ef4444] text-white flex items-center justify-center shrink-0">
                      <HiXMark className="size-4 stroke-[2.5]" />
                    </div>
                    <span className="text-sm font-semibold text-[#991b1b]">
                      Declined · back to original scope
                    </span>
                  </div>
                  <HiChevronRight className="size-4 text-[#b91c1c]/70 shrink-0" />
                </button>
              </div>
            </div>

            {/* Action button */}
            <button
              type="button"
              onClick={handleSaveAndLeave}
              className="w-full mt-6 py-3.5 px-6 rounded-full bg-[#0ea5e9] hover:bg-[#0284c7] text-white font-semibold text-sm shadow-sm shadow-sky-500/20 active:translate-y-0.5 transition-all text-center flex items-center justify-center cursor-pointer"
            >
              Save & leave queue
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
