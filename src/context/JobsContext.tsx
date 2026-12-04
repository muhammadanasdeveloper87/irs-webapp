"use client";

import React, { createContext, useContext, useMemo, useState } from "react";
import { initialJobs, JobItem } from "@/utils/lists";

const typePrefix: Record<string, string> = {
  Leak: "L",
  "Roofing PM": "RPM",
  "HVAC PM": "HPM",
  Custom: "CUS",
};

const targets: Record<string, number> = {
  Leak: 21,
  "Roofing PM": 14,
  "HVAC PM": 9,
  Custom: 4,
};

export const mockJobs: JobItem[] = (() => {
  const list = [...initialJobs];
  for (const [type, total] of Object.entries(targets)) {
    const seeds = initialJobs.filter((job) => job.type === type);
    for (let i = seeds.length; i < total; i++) {
      const seed = seeds[i % seeds.length];
      list.push({
        ...seed,
        reference: `${typePrefix[type]}-${String(i + 1).padStart(5, "0")}`,
        updated: "Nov 1",
      });
    }
  }
  return list;
})();

export const jobMetadata = {
  total: 48,
  countsByType: {
    All: 48,
    Leak: 21,
    "Roofing PM": 14,
    "HVAC PM": 9,
    Custom: 4,
  },
};

export const jobTypes = ["Leak", "Roofing PM", "HVAC PM", "Custom"] as const;
export const jobStatuses = ["New", "In Progress", "Needs Approval", "Completed"] as const;

interface NotificationState {
  status: "success" | "error" | "info" | "warning";
  title: string;
  message: string;
}

interface JobsContextType {
  jobs: JobItem[];
  setJobs: React.Dispatch<React.SetStateAction<JobItem[]>>;
  updateJob: (reference: string, patch: Partial<JobItem>) => void;
  notification: NotificationState | null;
  showNotification: (n: NotificationState) => void;
  hideNotification: () => void;
}

const JobsContext = createContext<JobsContextType | null>(null);

export function JobsProvider({ children }: { children: React.ReactNode }) {
  const [jobs, setJobs] = useState<JobItem[]>(mockJobs);
  const [notification, setNotification] = useState<NotificationState | null>(null);

  const updateJob = (reference: string, patch: Partial<JobItem>) => {
    setJobs((prev) =>
      prev.map((job) => (job.reference === reference ? { ...job, ...patch } : job))
    );
  };

  const showNotification = (n: NotificationState) => {
    setNotification(n);
  };

  const hideNotification = () => {
    setNotification(null);
  };

  const value = useMemo(
    () => ({
      jobs,
      setJobs,
      updateJob,
      notification,
      showNotification,
      hideNotification,
    }),
    [jobs, notification]
  );

  return <JobsContext.Provider value={value}>{children}</JobsContext.Provider>;
}

export function useJobs() {
  const value = useContext(JobsContext);
  if (!value) {
    throw new Error("useJobs must be used inside JobsProvider");
  }
  return value;
}
