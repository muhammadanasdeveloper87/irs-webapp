"use client";

import React, { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  HiArrowLeft,
  HiOutlinePhoto,
  HiOutlinePlus,
  HiOutlineDocumentText,
} from "react-icons/hi2";
import Card from "@/components/card/Card";
import ActionButton from "@/components/actionButton";
import Badge from "@/components/Badge";
import { Avatar } from "@/components/Avatar";
import ModalButton from "@/components/modalButton/modalButton";
import InputFields from "@/components/InputFields";
import TextAreaField from "@/components/TextAreaField";
import ButtonContainer from "@/components/buttonContainer";
import { useJobs, jobStatuses } from "@/context/JobsContext";
import { useForm } from "react-hook-form";

function JobDetailContent({
  params,
}: {
  params: Promise<{ reference: string }>;
}) {
  const router = useRouter();
  const { reference } = use(params);
  const { jobs, updateJob, showNotification } = useJobs();

  const job = jobs.find((j) => j.reference.toLowerCase() === reference.toLowerCase()) || jobs[0];

  const [selectedStatus, setSelectedStatus] = useState(job?.status || "In Progress");
  const [noteOpen, setNoteOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);

  const noteForm = useForm<{ note: string }>({
    defaultValues: { note: "" },
  });

  const assignForm = useForm<{ technician: string }>({
    defaultValues: { technician: "Alex Morgan" },
  });

  const handleStatusSave = () => {
    updateJob(job.reference, { status: selectedStatus });
    showNotification({
      status: "success",
      title: "Status updated",
      message: `${job.reference} status changed to ${selectedStatus}.`,
    });
  };

  const handleAddNote = (data: { note: string }) => {
    if (!data.note) return;
    const newDiary = [
      { text: `Mikey added note: ${data.note}`, time: "Just now", color: "brand" },
      ...(job.diary || []),
    ];
    updateJob(job.reference, {
      workNote: `${job.workNote}\n\nNote: ${data.note}`,
      diary: newDiary,
    });
    setNoteOpen(false);
    noteForm.reset();
    showNotification({
      status: "success",
      title: "Note added",
      message: "Note was successfully recorded in job diary.",
    });
  };

  const dotColors: Record<string, string> = {
    emerald: "bg-emerald-500",
    amber: "bg-amber-500",
    brand: "bg-[#0ea5e9]",
    rose: "bg-rose-500",
    slate: "bg-slate-400",
  };

  return (
    <div className="mx-auto min-w-0 max-w-[1400px] p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Back link */}
      <div>
        <Link
          href="/jobs"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0ea5e9] hover:text-[#0284c7] transition-colors"
        >
          <HiArrowLeft className="size-3.5" />
          <span>Back to Jobs</span>
        </Link>
      </div>

      {/* Top Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            {job.reference}
          </h1>
          <p className="mt-1 text-sm text-slate-500 font-medium">
            {job.location} · {job.date}
          </p>
          <div className="mt-2.5">
            <Badge variant="status">{job.status}</Badge>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <ActionButton
            label="Reassign"
            variant="secondary"
            onClick={() => setAssignOpen(true)}
          />
          <ActionButton
            label="Archive"
            variant="danger"
            onClick={() => {
              showNotification({
                status: "info",
                title: "Job archived",
                message: `${job.reference} has been archived.`,
              });
            }}
          />
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column (Report, Work accomplished, Diary) */}
        <div className="space-y-6 lg:col-span-8">
          {/* Card 1: Original Report */}
          <Card padding="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <Avatar
                  name={job.reporter}
                  initials={job.reporterInitials}
                  color="emerald"
                />
                <div>
                  <h3 className="font-bold text-sm text-slate-900 leading-tight">
                    {job.reporter}
                  </h3>
                  <p className="text-xs text-slate-500">{job.reporterRole}</p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-sky-50 text-[#0ea5e9] border border-sky-100">
                Original report · locked
              </span>
            </div>

            <p className="text-sm text-slate-700 leading-relaxed mb-6">
              {job.description}
            </p>

            {/* Photos preview boxes matching Screenshot 33 */}
            <div className="grid grid-cols-3 gap-4">
              {[1, 2, 3].map((_, idx) => (
                <div
                  key={idx}
                  className="h-28 sm:h-32 rounded-2xl bg-sky-100/60 border border-sky-200/50 flex items-center justify-center text-[#0ea5e9]/70 hover:bg-sky-100 transition-colors cursor-pointer"
                >
                  <HiOutlinePhoto className="size-8" />
                </div>
              ))}
            </div>
          </Card>

          {/* Card 2: Work accomplished */}
          <Card padding="p-6">
            <h2 className="text-base font-bold text-slate-900 mb-4">
              Work accomplished
            </h2>

            <div className="rounded-2xl bg-slate-50/90 border border-slate-100 p-4 mb-4 text-sm text-slate-700 leading-relaxed">
              {job.workNote}
            </div>

            <div className="flex items-center gap-3">
              <ActionButton
                label="Add note"
                variant="secondary"
                icon={<HiOutlinePlus className="size-4" />}
                onClick={() => setNoteOpen(true)}
              />
              <ActionButton
                label="Add photo"
                variant="secondary"
                icon={<HiOutlinePhoto className="size-4" />}
                onClick={() => {
                  showNotification({
                    status: "info",
                    title: "Add Photo",
                    message: "Photo upload simulation completed.",
                  });
                }}
              />
            </div>
          </Card>

          {/* Card 3: Diary Timeline */}
          <Card padding="p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-base font-bold text-slate-900">Diary</h2>
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-500">
                Read-only
              </span>
            </div>

            <div className="space-y-6">
              {job.diary?.map((entry, idx) => (
                <div key={idx} className="flex items-start gap-4">
                  <div
                    className={`size-2.5 rounded-full mt-1.5 shrink-0 ${
                      dotColors[entry.color || "slate"] || "bg-slate-400"
                    }`}
                  />
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 leading-tight">
                      {entry.text}
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5">{entry.time}</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Right Column (Status, Assigned to, Client) */}
        <div className="space-y-6 lg:col-span-4">
          {/* Card: Status Selector */}
          <Card padding="p-6">
            <h2 className="text-base font-bold text-slate-900 mb-4">Status</h2>

            <div className="grid grid-cols-2 gap-2 mb-6">
              {jobStatuses.map((st) => {
                const isActive = selectedStatus === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setSelectedStatus(st)}
                    className={`px-3 py-2.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      isActive
                        ? "bg-[#0ea5e9] text-white shadow-sm"
                        : "bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200/70"
                    }`}
                  >
                    {st}
                  </button>
                );
              })}
            </div>

            <ActionButton
              label="Save changes"
              onClick={handleStatusSave}
              className="w-full rounded-2xl py-3 font-bold"
            />
          </Card>

          {/* Card: Assigned to */}
          <Card padding="p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-slate-900">Assigned to</h2>
              <button
                type="button"
                onClick={() => setAssignOpen(true)}
                className="text-xs font-semibold text-[#0ea5e9] hover:underline cursor-pointer"
              >
                Change
              </button>
            </div>

            <div className="space-y-3">
              {job.assigned?.map((tech, idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <Avatar
                    name={tech.name}
                    initials={tech.initials}
                    color={tech.color || "brand"}
                  />
                  <span className="text-sm font-bold text-slate-900">
                    {tech.name}
                  </span>
                </div>
              ))}
            </div>
          </Card>

          {/* Card: Client */}
          <Card padding="p-6">
            <h2 className="text-base font-bold text-slate-900 mb-4">Client</h2>
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-500 font-medium">Client</span>
              <span className="font-bold text-slate-900">{job.client}</span>
            </div>
          </Card>
        </div>
      </div>

      {/* Add Note Modal using dynamic ModalButton */}
      <ModalButton
        open={noteOpen}
        setOpen={setNoteOpen}
        title="Add Diary Note"
      >
        <form onSubmit={noteForm.handleSubmit(handleAddNote)} className="space-y-4">
          <TextAreaField
            label="Note Details"
            fieldName="note"
            control={noteForm.control}
            rules={{ required: "Note content is required" }}
            placeholder="Type your notes or observations here..."
            rows={4}
          />
          <ButtonContainer>
            <ActionButton
              label="Cancel"
              variant="secondary"
              onClick={() => setNoteOpen(false)}
            />
            <ActionButton label="Save Note" type="submit" />
          </ButtonContainer>
        </form>
      </ModalButton>

      {/* Reassign Modal */}
      <ModalButton
        open={assignOpen}
        setOpen={setAssignOpen}
        title="Reassign Technician"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-500">
            Choose a technician to assign to {job.reference}.
          </p>
          <div className="space-y-2">
            {[
              { name: "Alex Morgan", initials: "AM", color: "brand" },
              { name: "Dana Kim", initials: "DK", color: "violet" },
              { name: "John Rivera", initials: "JR", color: "amber" },
            ].map((tech, idx) => (
              <div
                key={idx}
                onClick={() => {
                  updateJob(job.reference, {
                    assigned: [tech],
                    diary: [
                      {
                        text: `Mikey reassigned job to ${tech.name}`,
                        time: "Just now",
                        color: "brand",
                      },
                      ...(job.diary || []),
                    ],
                  });
                  setAssignOpen(false);
                  showNotification({
                    status: "success",
                    title: "Technician assigned",
                    message: `${tech.name} was assigned to ${job.reference}.`,
                  });
                }}
                className="flex items-center justify-between p-3 rounded-2xl border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <Avatar {...tech} />
                  <span className="text-sm font-bold text-slate-900">
                    {tech.name}
                  </span>
                </div>
                <span className="text-xs font-semibold text-[#0ea5e9]">
                  Assign
                </span>
              </div>
            ))}
          </div>
        </div>
      </ModalButton>
    </div>
  );
}

export default function JobDetailPage(props: {
  params: Promise<{ reference: string }>;
}) {
  return (
    <React.Suspense fallback={<div className="p-8 text-slate-500">Loading job...</div>}>
      <JobDetailContent {...props} />
    </React.Suspense>
  );
}
