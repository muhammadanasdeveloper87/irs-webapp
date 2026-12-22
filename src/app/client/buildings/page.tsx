"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";

import Card from "@/client-portal/components/card/Card";
import BuildingCard from "@/client-portal/components/buildings/BuildingCard";
import {
  buildingsApi,
  getApiErrorMessage,
  type BuildingRecord,
} from "@/services/buildings.service";

export default function BuildingsPage() {
  const [buildings, setBuildings] = useState<BuildingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadBuildings = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const firstPage = await buildingsApi.list({
        status: "active",
        page: 1,
        limit: 100,
      });

      let records = [...firstPage.data];

      // Load additional pages too, so clients with more than 100 buildings
      // do not silently lose the remainder of their portfolio.
      if (firstPage.meta.totalPages > 1) {
        const remainingPages = await Promise.all(
          Array.from(
            { length: firstPage.meta.totalPages - 1 },
            (_, index) =>
              buildingsApi.list({
                status: "active",
                page: index + 2,
                limit: 100,
              }),
          ),
        );

        records = records.concat(
          ...remainingPages.map((page) => page.data),
        );
      }

      setBuildings(records);
    } catch (requestError) {
      setBuildings([]);
      setError(getApiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBuildings();
  }, [loadBuildings]);

  if (loading) {
    return (
      <div
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3"
        aria-busy="true"
        aria-label="Loading buildings"
      >
        {Array.from({ length: 3 }, (_, index) => (
          <div
            key={index}
            className="h-[330px] animate-pulse rounded-3xl border border-[#e6eef3] bg-white"
          />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <Card className="px-5 py-8 text-center">
        <h1 className="text-lg font-extrabold text-[#12202b]">
          Buildings could not be loaded
        </h1>
        <p role="alert" className="mt-2 text-sm text-[#647482]">
          {error}
        </p>
        <button
          type="button"
          onClick={() => void loadBuildings()}
          className="mt-5 rounded-xl bg-[#1e8fe1] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0878c5]"
        >
          Try again
        </button>
      </Card>
    );
  }

  if (buildings.length === 0) {
    return (
      <Card className="px-5 py-10 text-center">
        <h1 className="text-lg font-extrabold text-[#12202b]">
          No active buildings
        </h1>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#647482]">
          No active buildings are currently linked to your organization.
        </p>
        <Link
          href="/client/clients"
          className="mt-4 inline-block text-sm font-bold text-[#0e90d2] hover:underline"
        >
          Back to Client Info
        </Link>
      </Card>
    );
  }

  return (
    <section aria-label="Your buildings">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-[#647482]">
          {buildings.length} {buildings.length === 1 ? "building" : "buildings"}
        </p>
      </div>

      <ul className="grid grid-cols-1 gap-4 antialiased sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
        {buildings.map((building) => (
          <li key={building.id} className="min-w-0">
            <BuildingCard building={building} />
          </li>
        ))}
      </ul>
    </section>
  );
}
