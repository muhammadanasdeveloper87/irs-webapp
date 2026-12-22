"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import { FiUsers, FiBriefcase } from "react-icons/fi";
import StatCard, { StatCardProps } from "@/client-portal/components/card/StatCard";
import DetailsCard, { DetailItem } from "@/client-portal/components/card/DetailsCard";
import NoticeCard from "@/client-portal/components/card/NoticeCard";
import Card from "@/client-portal/components/card/Card";
import {
  clientPortalApi,
  getApiErrorMessage,
  type ClientPortalOverview,
} from "@/services/client-portal.service";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap" });

function formatDate(value: string, options: Intl.DateTimeFormatOptions): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, options).format(date);
}

function formatRelativeDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  const now = new Date();
  const dateKey = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const todayKey = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dayDifference = Math.round((todayKey - dateKey) / 86_400_000);

  if (dayDifference === 0) return "Today";
  if (dayDifference === 1) return "Yesterday";
  return formatDate(value, { month: "short", day: "numeric", year: "numeric" });
}

function serviceLabel(value: ClientPortalOverview["client"]["services"]): string {
  if (value === "BOTH") return "Roofing + HVAC";
  return value === "HVAC" ? "HVAC" : "Roofing";
}

function LoadingState() {
  return (
    <div className={`${jakarta.className} space-y-4 antialiased sm:space-y-6`} aria-busy="true" aria-label="Loading client information">
      <section className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4 min-[1180px]:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-[145px] animate-pulse rounded-3xl border border-[#e6eef3] bg-white" />
        ))}
      </section>
      <div className="grid items-start gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="h-[300px] animate-pulse rounded-3xl border border-[#e6eef3] bg-white" />
        <div className="h-[150px] animate-pulse rounded-3xl bg-[#e5f5fc]" />
      </div>
    </div>
  );
}

export default function Clients() {
  const [overview, setOverview] = useState<ClientPortalOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await clientPortalApi.getOverview();
      setOverview(result);
    } catch (requestError) {
      setOverview(null);
      setError(getApiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  if (loading && !overview) return <LoadingState />;

  if (!overview) {
    return (
      <div className={`${jakarta.className} antialiased`}>
        <Card className="px-5 py-8 text-center sm:px-8">
          <h2 className="text-base font-extrabold text-[#12202b]">Client information unavailable</h2>
          <p className="mx-auto mt-2 max-w-lg text-[13px] leading-5 text-[#647482]">
            {error || "We could not load your organization information."}
          </p>
          <button
            type="button"
            onClick={() => void loadOverview()}
            className="mt-5 rounded-xl bg-[#1e8fe1] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#0878c5]"
          >
            Try again
          </button>
        </Card>
      </div>
    );
  }

  const { client, statistics, lastUpdate } = overview;
  const lastUpdateTime = lastUpdate
    ? formatDate(lastUpdate.updatedAt, { hour: "numeric", minute: "2-digit" })
    : "";

  const stats: StatCardProps[] = [
    {
      icon: FiUsers,
      label: "Buildings",
      value: statistics.buildingCount,
      badge: `${statistics.roofingBuildingCount} with roofing`,
      badgeTone: "success",
    },
    {
      icon: FiBriefcase,
      label: "Open leaks",
      value: statistics.openLeakCount,
      badge: `${statistics.inProgressLeakCount} in progress`,
      badgeTone: statistics.openLeakCount > 0 ? "warning" : "success",
    },
    {
      icon: FiBriefcase,
      label: "Roofing PMs",
      value: statistics.roofingPmCount,
      badge: `${statistics.inProgressRoofingPmCount} in progress`,
      badgeTone: "warning",
    },
    {
      icon: FiBriefcase,
      label: "Last update",
      value: lastUpdate ? formatRelativeDate(lastUpdate.updatedAt) : "—",
      badge: lastUpdate ? `${lastUpdate.reference} · ${lastUpdateTime}` : "No activity yet",
      badgeTone: "neutral",
    },
  ];

  const organization: DetailItem[] = [
    { label: "Organization", value: client.name },
    { label: "Address", value: client.address || "Not provided" },
    { label: "Client ID", value: <span className="break-all font-mono text-xs">{client.id}</span> },
    { label: "Services", value: serviceLabel(client.services) },
    {
      label: "Client since",
      value: formatDate(client.createdAt, { month: "long", year: "numeric" }),
    },
  ];

  return (
    <div className={`${jakarta.className} space-y-4 antialiased sm:space-y-6`}>
      <section
        aria-label="Summary"
        className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4 min-[1180px]:grid-cols-4"
      >
        {stats.map((stat) => (
          <StatCard key={stat.label} {...stat} />
        ))}
      </section>

      <div className="grid items-start gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_420px]">
        <DetailsCard title="Organization" items={organization} />
        <NoticeCard
          title="Need to update your details?"
          description="Contact your IRS account manager. Profile changes are made by IRS staff."
        />
      </div>

      {error && (
        <p role="alert" className="text-xs font-medium text-rose-600">
          Your information is shown, but the latest refresh failed: {error}
        </p>
      )}
      {loading && <p role="status" className="text-xs text-[#647482]">Refreshing organization information…</p>}
    </div>
  );
}
