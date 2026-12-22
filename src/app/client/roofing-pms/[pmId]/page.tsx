'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { FiArrowLeft, FiCalendar, FiCloud, FiTool, FiUser } from 'react-icons/fi';

import Card from '@/client-portal/components/card/Card';
import InspectionFindings from '@/client-portal/components/roofing-pms/InspectionFindings';
import PhotoGallery from '@/client-portal/components/roofing-pms/PhotoGallery';
import PmProgress from '@/client-portal/components/roofing-pms/PmProgress';
import LeakStatusBadge from '@/client-portal/components/leaks/LeakStatusBadge';
import {
  clientPortalApi,
  getApiErrorMessage,
  type ClientRoofingPmRecord,
} from '@/services/client-portal.service';

function formatDate(value: string | null): string {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not recorded';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

function SummaryCard({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  label: string;
  value: string;
}) {
  return (
    <Card className="min-w-0 p-4">
      <div className="flex items-center gap-2 text-xs font-semibold text-[#647482]">
        <Icon className="size-4 shrink-0" aria-hidden />
        {label}
      </div>
      <p className="mt-2 break-words text-base font-extrabold text-[#12202b]">
        {value}
      </p>
    </Card>
  );
}

export default function RoofingPmDetailsPage() {
  const params = useParams<{ pmId: string }>();
  const reference = params.pmId;

  const [pm, setPm] = useState<ClientRoofingPmRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const objectUrls: string[] = [];

    async function loadPm() {
      setLoading(true);
      setError('');
      setPm(null);

      try {
        const record = await clientPortalApi.getRoofingPm(reference);
        const photos = await Promise.all(
          record.photos.map(async (photo) => {
            try {
              const blob = await clientPortalApi.getRoofingPmPhoto(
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

        setPm({ ...record, photos });
      } catch (requestError) {
        if (!cancelled) {
          setError(getApiErrorMessage(requestError));
          setPm(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    if (reference) void loadPm();

    return () => {
      cancelled = true;
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [reference]);

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading Roofing PM inspection">
        <div className="h-28 animate-pulse rounded-3xl bg-white" />
        <div className="h-[420px] animate-pulse rounded-3xl bg-white" />
      </div>
    );
  }

  if (!pm) {
    return (
      <Card className="px-5 py-10 text-center">
        <h1 className="text-lg font-extrabold text-[#12202b]">
          Roofing PM inspection unavailable
        </h1>
        <p role="alert" className="mt-2 text-sm text-[#647482]">
          {error || 'This inspection could not be found.'}
        </p>
        <Link
          href="/client/roofing-pms"
          className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[#0e90d2] hover:underline"
        >
          <FiArrowLeft aria-hidden />
          Back to Roofing PMs
        </Link>
      </Card>
    );
  }

  const buildingName = pm.building?.name || 'Building not recorded';
  const sectionName = pm.section?.name || 'Section not recorded';

  return (
    <div className="space-y-4 antialiased sm:space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            href="/client/roofing-pms"
            className="mb-3 inline-flex items-center gap-2 text-xs font-bold text-[#0e90d2] hover:underline"
          >
            <FiArrowLeft aria-hidden />
            All Roofing PMs
          </Link>
          <h1 className="text-xl font-extrabold text-[#12202b]">
            {pm.reference}
          </h1>
          <p className="mt-1 text-sm text-[#647482]">
            {buildingName} · {sectionName}
          </p>
        </div>
        <LeakStatusBadge status={pm.status} size="lg" />
      </div>

      <section
        aria-label="Inspection summary"
        className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 lg:grid-cols-4 sm:gap-4"
      >
        <SummaryCard icon={FiUser} label="Inspector" value={pm.inspectorName || 'Not recorded'} />
        <SummaryCard icon={FiCalendar} label="Inspection date" value={formatDate(pm.inspectionDate)} />
        <SummaryCard icon={FiCloud} label="Weather" value={pm.weather || 'Not recorded'} />
        <SummaryCard icon={FiTool} label="Repairs recorded" value={`${pm.repairsCount} · ${pm.repairsMade || 'No repair notes'}`} />
      </section>

      <div className="grid items-start gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4 sm:space-y-5">
          <InspectionFindings pm={pm} />
          <PhotoGallery
            photos={pm.photos}
            total={pm.photos.length}
            reference={pm.reference}
          />
        </div>
        <div className="min-w-0 space-y-4 sm:space-y-5">
          <PmProgress pm={pm} />
          <Card className="p-4">
            <h2 className="text-sm font-extrabold text-[#12202b]">
              Inspection record
            </h2>
            <dl className="mt-3 space-y-3 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-[#647482]">Building</dt>
                <dd className="text-right font-bold text-[#12202b]">{buildingName}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#647482]">Roof section</dt>
                <dd className="text-right font-bold text-[#12202b]">{sectionName}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#647482]">Last updated</dt>
                <dd className="text-right font-bold text-[#12202b]">{formatDate(pm.updatedAt)}</dd>
              </div>
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
}
