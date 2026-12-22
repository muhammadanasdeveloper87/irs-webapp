'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useForm, useWatch } from 'react-hook-form';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { FiSearch } from 'react-icons/fi';

import DynamicTabs from '@/client-portal/components/DynamicTabs/DynamicTabs';
import DynamicTable from '@/client-portal/components/DynamicTable/DynamicTable';
import InputFields from '@/client-portal/components/InputFields';
import SelectFields from '@/client-portal/components/SelectFields';
import Card from '@/client-portal/components/card/Card';
import LeakStatusBadge from '@/client-portal/components/leaks/LeakStatusBadge';
import {
  clientPortalApi,
  getApiErrorMessage,
  type ClientLeakRecord,
  type ClientLeakStatus,
} from '@/services/client-portal.service';

const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], display: 'swap' });

const ROWS_PER_PAGE = 6;
const STATUSES: ClientLeakStatus[] = [
  'New',
  'In Progress',
  'Needs Approval',
  'Completed',
];

interface LeakFilters {
  search: string;
  building: string;
  section: string;
  status: string;
  date: string;
}

const unique = (values: string[]) => Array.from(new Set(values));

function monthKey(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

/** Makes the whole table cell open the leak. */
function CellLink({
  reference,
  primary = false,
  children,
}: {
  reference: string;
  primary?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={`/client/leaks/${encodeURIComponent(reference)}`}
      tabIndex={primary ? undefined : -1}
      aria-hidden={primary ? undefined : true}
      className="block after:absolute after:inset-0"
    >
      {children}
    </Link>
  );
}

function toTableRow(leak: ClientLeakRecord) {
  const buildingName = leak.building?.name || 'Building unavailable';
  const sectionName = leak.section?.name || 'Section not recorded';

  return {
    ...leak,
    referenceDisplay: (
      <CellLink reference={leak.reference} primary>
        <span className="whitespace-nowrap font-extrabold text-[#12202b]">
          {leak.reference}
        </span>
      </CellLink>
    ),
    locationDisplay: (
      <CellLink reference={leak.reference}>
        <span className="whitespace-normal font-semibold text-[#12202b]">
          {buildingName} · {sectionName}
          <span className="block text-xs font-medium text-[#6b7a8a] sm:hidden">
            Reported {formatDate(leak.reportedAt)}
          </span>
        </span>
      </CellLink>
    ),
    reportedDisplay: (
      <CellLink reference={leak.reference}>
        <span className="text-[#6b7a8a]">{formatDate(leak.reportedAt)}</span>
      </CellLink>
    ),
    statusDisplay: (
      <CellLink reference={leak.reference}>
        <LeakStatusBadge status={leak.status} />
      </CellLink>
    ),
    updatedDisplay: (
      <CellLink reference={leak.reference}>
        <span className="text-[#6b7a8a]">{formatDate(leak.updatedAt)}</span>
      </CellLink>
    ),
  };
}

const TABLE_STYLES = [
  '[&>div>div:first-child]:!rounded-3xl [&>div>div:first-child]:!border-0 [&>div>div:first-child]:!max-h-none [&>div>div:first-child]:!shadow-[0_6px_20px_rgba(30,60,100,0.07)]',
  '[&_thead]:!bg-[#f3f7fa] [&_thead_tr]:!border-0 [&_thead_tr]:!bg-[#f3f7fa]',
  'max-sm:[&_th]:!whitespace-normal [&_th]:!h-[38px] max-[359px]:[&_th]:!px-2 max-[359px]:[&_td]:!px-2 [&_th]:!px-3 [&_th]:!py-0 [&_th]:!text-[11px] [&_th]:!tracking-normal [&_th]:!text-[#6b7a8a] sm:[&_th]:!px-6',
  '[&_td]:relative [&_td]:!h-14 [&_td]:!px-3 [&_td]:!py-4 [&_td]:!text-[13px] sm:[&_td]:!px-6',
  '[&_tbody>tr]:border-[#e6eef3]',
  'lg:[&_th:nth-child(1)]:w-[11.33%] lg:[&_th:nth-child(2)]:w-[48.67%] lg:[&_th:nth-child(3)]:w-[12.17%] lg:[&_th:nth-child(4)]:w-[13.83%]',
  'max-sm:[&_th:nth-child(3)]:hidden max-sm:[&_td:nth-child(3)]:hidden max-sm:[&_th:nth-child(5)]:hidden max-sm:[&_td:nth-child(5)]:hidden',
].join(' ');

const SELECT_STYLES =
  'min-w-0 [&_select]:!h-11 [&_select]:!w-full [&_select]:!min-w-0 [&_select]:!rounded-xl [&_select]:!border-[#e2ebf1] [&_select]:!pl-3.5 [&_select]:!text-xs [&_select]:!font-semibold [&_select]:!text-[#5f6f7e] [&_svg]:!text-[#5f6f7e]';

export default function LeaksPage() {
  const [leaks, setLeaks] = useState<ClientLeakRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);

  const filters = useForm<LeakFilters>({
    defaultValues: {
      search: '',
      building: '',
      section: '',
      status: '',
      date: '',
    },
  });
  const values = useWatch({ control: filters.control });
  const { watch } = filters;

  const loadLeaks = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const firstPage = await clientPortalApi.listLeaks({
        page: 1,
        limit: 100,
      });

      let records = [...firstPage.data];
      if (firstPage.meta.totalPages > 1) {
        const remainingPages = await Promise.all(
          Array.from(
            { length: firstPage.meta.totalPages - 1 },
            (_, index) =>
              clientPortalApi.listLeaks({
                page: index + 2,
                limit: 100,
              }),
          ),
        );
        records = records.concat(
          ...remainingPages.map((result) => result.data),
        );
      }

      setLeaks(records);
    } catch (requestError) {
      setLeaks([]);
      setError(getApiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLeaks();
  }, [loadLeaks]);

  useEffect(() => {
    const subscription = watch(() => setPage(0));
    return () => subscription.unsubscribe();
  }, [watch]);

  const buildingOptions = unique(
    leaks.map((leak) => leak.building?.name || 'Building unavailable'),
  ).sort();
  const sectionOptions = unique(
    leaks.map((leak) => leak.section?.name || 'Section not recorded'),
  ).sort();
  const dateOptions = unique(
    leaks.map((leak) => monthKey(leak.reportedAt)).filter(Boolean),
  ).sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

  const search = (values.search ?? '').trim().toLowerCase();
  const filtered = leaks.filter((leak) => {
    const buildingName = leak.building?.name || 'Building unavailable';
    const sectionName = leak.section?.name || 'Section not recorded';

    return (
      (!search ||
        leak.reference.toLowerCase().includes(search) ||
        buildingName.toLowerCase().includes(search) ||
        sectionName.toLowerCase().includes(search) ||
        leak.description.toLowerCase().includes(search)) &&
      (!values.building || buildingName === values.building) &&
      (!values.section || sectionName === values.section) &&
      (!values.status || leak.status === values.status) &&
      (!values.date || monthKey(leak.reportedAt) === values.date)
    );
  });

  const renderTabContent = (rows: ClientLeakRecord[]) => {
    const tableData = rows.map(toTableRow);

    return (
      <div className="mt-4 space-y-4 sm:mt-6 sm:space-y-6">
        <Card className="!rounded-[20px] p-3.5">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:flex">
            <InputFields
              fieldName="search"
              control={filters.control}
              variant="auth"
              leftIcon={FiSearch}
              placeholder="Search reference, building or section"
              aria-label="Search leaks"
              className="col-span-full min-w-0 xl:flex-1 [&_input]:!h-11 [&_input]:!rounded-xl lg:[&_input]:!text-[13px]"
            />
            <SelectFields
              label="Building"
              fieldName="building"
              control={filters.control}
              variant="filter"
              placeholder="Building"
              options={buildingOptions}
              className={`${SELECT_STYLES} xl:w-[150px]`}
            />
            <SelectFields
              label="Section"
              fieldName="section"
              control={filters.control}
              variant="filter"
              placeholder="Section"
              options={sectionOptions}
              className={`${SELECT_STYLES} xl:w-[130px]`}
            />
            <SelectFields
              label="Status"
              fieldName="status"
              control={filters.control}
              variant="filter"
              placeholder="Status"
              options={STATUSES}
              className={`${SELECT_STYLES} xl:w-[145px]`}
            />
            <SelectFields
              label="Date"
              fieldName="date"
              control={filters.control}
              variant="filter"
              placeholder="Date"
              options={dateOptions}
              className={`${SELECT_STYLES} xl:w-[110px]`}
            />
          </div>
        </Card>

        <div className={`w-full min-w-0 ${TABLE_STYLES}`}>
          <DynamicTable
            tableHeader={[
              'REFERENCE',
              'BUILDING · SECTION',
              'REPORTED',
              'STATUS',
              'UPDATED',
            ]}
            verifyParam={[
              'referenceDisplay',
              'locationDisplay',
              'reportedDisplay',
              'statusDisplay',
              'updatedDisplay',
            ]}
            data={tableData.slice(
              page * ROWS_PER_PAGE,
              (page + 1) * ROWS_PER_PAGE,
            )}
            count={rows.length}
            page={page}
            rowsPerPage={ROWS_PER_PAGE}
            onPageChange={setPage}
            fetchList={() => rows}
            itemLabel="leaks"
          />
          {rows.length === 0 && (
            <p role="status" className="py-6 text-center text-sm text-[#6b7a8a]">
              No leaks match your search or filters.
            </p>
          )}
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div
        className="grid gap-4"
        aria-busy="true"
        aria-label="Loading leak reports"
      >
        <div className="h-28 animate-pulse rounded-3xl bg-white" />
        <div className="h-[380px] animate-pulse rounded-3xl bg-white" />
      </div>
    );
  }

  if (error) {
    return (
      <Card className="px-5 py-8 text-center">
        <h1 className="text-lg font-extrabold text-[#12202b]">
          Leak reports could not be loaded
        </h1>
        <p role="alert" className="mt-2 text-sm text-[#647482]">
          {error}
        </p>
        <button
          type="button"
          onClick={() => void loadLeaks()}
          className="mt-5 rounded-xl bg-[#1e8fe1] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0878c5]"
        >
          Try again
        </button>
      </Card>
    );
  }

  const tabsConfig = [
    {
      title: 'All',
      count: filtered.length,
      component: renderTabContent(filtered),
    },
    ...STATUSES.map((status) => {
      const rows = filtered.filter((leak) => leak.status === status);
      return {
        title: status,
        count: rows.length,
        component: renderTabContent(rows),
      };
    }),
  ];

  return (
    <div className={`${jakarta.className} min-w-0 antialiased`}>
      {leaks.length === 0 ? (
        <Card className="px-5 py-10 text-center">
          <h1 className="text-lg font-extrabold text-[#12202b]">
            No leak reports yet
          </h1>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#647482]">
            Leak reports linked to your organization will appear here after they are submitted by your service team.
          </p>
          <Link
            href="/client/buildings"
            className="mt-4 inline-block text-sm font-bold text-[#0e90d2] hover:underline"
          >
            View buildings
          </Link>
        </Card>
      ) : (
        <>
          <p className="mb-3 text-sm text-[#647482]">
            {leaks.length} {leaks.length === 1 ? 'leak report' : 'leak reports'}
          </p>
          <DynamicTabs steps={tabsConfig} onChange={() => setPage(0)} />
        </>
      )}
    </div>
  );
}
