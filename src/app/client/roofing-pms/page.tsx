'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Card from '@/client-portal/components/card/Card';
import RoofingPmList from '@/client-portal/components/roofing-pms/RoofingPmList';
import {
  clientPortalApi,
  getApiErrorMessage,
  type ClientRoofingPmRecord,
} from '@/services/client-portal.service';

export default function RoofingPmsPage() {
  const [records, setRecords] = useState<ClientRoofingPmRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const firstPage = await clientPortalApi.listRoofingPms({
        page: 1,
        limit: 100,
      });

      let allRecords = [...firstPage.data];
      if (firstPage.meta.totalPages > 1) {
        const remainingPages = await Promise.all(
          Array.from(
            { length: firstPage.meta.totalPages - 1 },
            (_, index) =>
              clientPortalApi.listRoofingPms({
                page: index + 2,
                limit: 100,
              }),
          ),
        );
        allRecords = allRecords.concat(
          ...remainingPages.map((page) => page.data),
        );
      }

      setRecords(allRecords);
    } catch (requestError) {
      setRecords([]);
      setError(getApiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRecords();
  }, [loadRecords]);

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading Roofing PM inspections">
        <div className="h-28 animate-pulse rounded-3xl bg-white" />
        <div className="h-[380px] animate-pulse rounded-3xl bg-white" />
      </div>
    );
  }

  if (error) {
    return (
      <Card className="px-5 py-8 text-center">
        <h1 className="text-lg font-extrabold text-[#12202b]">
          Roofing PM inspections could not be loaded
        </h1>
        <p role="alert" className="mt-2 text-sm text-[#647482]">
          {error}
        </p>
        <button
          type="button"
          onClick={() => void loadRecords()}
          className="mt-5 rounded-xl bg-[#1e8fe1] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0878c5]"
        >
          Try again
        </button>
      </Card>
    );
  }

  if (records.length === 0) {
    return (
      <Card className="px-5 py-10 text-center">
        <h1 className="text-lg font-extrabold text-[#12202b]">
          No Roofing PM inspections yet
        </h1>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#647482]">
          Roofing maintenance inspections linked to your organization will appear here after they are recorded by your service team.
        </p>
      </Card>
    );
  }

  return <RoofingPmList records={records} />;
}
