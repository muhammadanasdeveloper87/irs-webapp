'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { FiArrowLeft } from 'react-icons/fi';

import Card from '@/client-portal/components/card/Card';
import LeakProgress from '@/client-portal/components/leaks/LeakProgress';
import LeakReportCard from '@/client-portal/components/leaks/LeakReportCard';
import LeakNotes from '@/client-portal/components/leaks/LeakNotes';
import LeakDetailsCard from '@/client-portal/components/leaks/LeakDetailsCard';
import ContactCard from '@/client-portal/components/leaks/ContactCard';
import {
  clientPortalApi,
  getApiErrorMessage,
  type ClientLeakRecord,
} from '@/services/client-portal.service';

export default function LeakDetailsPage() {
  const params = useParams<{ leakId: string }>();
  const reference = params.leakId;

  const [leak, setLeak] = useState<ClientLeakRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const objectUrls: string[] = [];

    async function loadLeak() {
      setLoading(true);
      setError('');
      setLeak(null);

      try {
        const record = await clientPortalApi.getLeak(reference);

        const photos = await Promise.all(
          record.photos.map(async (photo) => {
            try {
              const blob = await clientPortalApi.getLeakPhoto(
                reference,
                photo.id,
              );
              const url = URL.createObjectURL(blob);
              objectUrls.push(url);
              return { ...photo, url };
            } catch {
              return { ...photo, url: null };
            }
          }),
        );

        if (cancelled) {
          objectUrls.forEach((url) => URL.revokeObjectURL(url));
          return;
        }

        setLeak({ ...record, photos });
      } catch (requestError) {
        if (!cancelled) {
          setLeak(null);
          setError(getApiErrorMessage(requestError));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    if (reference) void loadLeak();

    return () => {
      cancelled = true;
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [reference]);

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading leak report">
        <div className="h-24 animate-pulse rounded-3xl bg-white" />
        <div className="h-[360px] animate-pulse rounded-3xl bg-white" />
      </div>
    );
  }

  if (!leak) {
    return (
      <Card className="px-5 py-10 text-center">
        <h1 className="text-lg font-extrabold text-[#12202b]">
          Leak report unavailable
        </h1>
        <p role="alert" className="mt-2 text-sm text-[#647482]">
          {error || 'This leak report could not be found.'}
        </p>
        <Link
          href="/client/leaks"
          className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[#0e90d2] hover:underline"
        >
          <FiArrowLeft aria-hidden />
          Back to leaks
        </Link>
      </Card>
    );
  }

  return (
    <div className="space-y-4 antialiased sm:space-y-6">
      <Link
        href="/client/leaks"
        className="inline-flex items-center gap-2 text-xs font-bold text-[#0e90d2] hover:underline"
      >
        <FiArrowLeft aria-hidden />
        All leak reports
      </Link>

      <LeakProgress status={leak.status} />

      <div className="grid items-start gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4 sm:space-y-5">
          <LeakReportCard leak={leak} />
          <LeakNotes
            status={leak.status}
            reportedAt={leak.reportedAt}
            updatedAt={leak.updatedAt}
            completedAt={leak.completedAt}
          />
        </div>

        <div className="min-w-0 space-y-4 sm:space-y-5">
          <LeakDetailsCard leak={leak} />
          <ContactCard reference={leak.reference} />
        </div>
      </div>
    </div>
  );
}
