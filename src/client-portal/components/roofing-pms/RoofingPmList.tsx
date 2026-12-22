'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useForm, useWatch } from 'react-hook-form';
import { FiSearch } from 'react-icons/fi';

import DynamicTabs from '@/client-portal/components/DynamicTabs/DynamicTabs';
import DynamicTable from '@/client-portal/components/DynamicTable/DynamicTable';
import InputFields from '@/client-portal/components/InputFields';
import SelectFields from '@/client-portal/components/SelectFields';
import Card from '@/client-portal/components/card/Card';
import LeakStatusBadge from '@/client-portal/components/leaks/LeakStatusBadge';
import type {
  ClientRoofingPmRecord,
  ClientRoofingPmStatus,
} from '@/services/client-portal.service';

const ROWS_PER_PAGE = 6;
const STATUSES: ClientRoofingPmStatus[] = [
  'New',
  'In Progress',
  'Needs Approval',
  'Completed',
];

interface ListFilters {
  search: string;
  building: string;
  section: string;
  status: string;
  date: string;
}

const unique = (values: string[]) => Array.from(new Set(values));

function inspectionDate(record: ClientRoofingPmRecord): string {
  return record.inspectionDate || record.reportedAt;
}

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
      href={`/client/roofing-pms/${encodeURIComponent(reference)}`}
      tabIndex={primary ? undefined : -1}
      aria-hidden={primary ? undefined : true}
      className="block after:absolute after:inset-0"
    >
      {children}
    </Link>
  );
}

const TABLE_STYLES = [
  '[&>div>div:first-child]:!rounded-3xl [&>div>div:first-child]:!border-0 [&>div>div:first-child]:!max-h-none [&>div>div:first-child]:!shadow-[0_6px_20px_rgba(30,60,100,0.07)]',
  '[&_thead]:!bg-[#f3f7fa] [&_thead_tr]:!border-0 [&_thead_tr]:!bg-[#f3f7fa]',
  'max-sm:[&_th]:!whitespace-normal [&_th]:!h-[38px] max-[359px]:[&_th]:!px-2 max-[359px]:[&_td]:!px-2 [&_th]:!px-3 [&_th]:!py-0 [&_th]:!text-[11px] [&_th]:!tracking-normal [&_th]:!text-[#6b7a8a] sm:[&_th]:!px-6',
  '[&_td]:relative [&_td]:!h-14 [&_td]:!px-3 [&_td]:!py-4 [&_td]:!text-[13px] sm:[&_td]:!px-6',
  '[&_tbody>tr]:border-[#e6eef3]',
  'lg:[&_th:nth-child(1)]:w-[12.17%] lg:[&_th:nth-child(2)]:w-[38%] lg:[&_th:nth-child(3)]:w-[15%] lg:[&_th:nth-child(4)]:w-[15%]',
  'max-sm:[&_th:nth-child(3)]:hidden max-sm:[&_td:nth-child(3)]:hidden max-sm:[&_th:nth-child(4)]:hidden max-sm:[&_td:nth-child(4)]:hidden',
].join(' ');

const SELECT_STYLES =
  'min-w-0 [&_select]:!h-11 [&_select]:!w-full [&_select]:!min-w-0 [&_select]:!rounded-xl [&_select]:!border-[#e2ebf1] [&_select]:!pl-3.5 [&_select]:!text-xs [&_select]:!font-semibold [&_select]:!text-[#5f6f7e] [&_svg]:!text-[#5f6f7e]';

export default function RoofingPmList({
  records,
}: {
  records: ClientRoofingPmRecord[];
}) {
  const [page, setPage] = useState(0);
  const filters = useForm<ListFilters>({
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

  useEffect(() => {
    const subscription = watch(() => setPage(0));
    return () => subscription.unsubscribe();
  }, [watch]);

  const buildingOptions = useMemo(
    () => unique(records.map((record) => record.building?.name || 'Building not recorded')).sort(),
    [records],
  );
  const sectionOptions = useMemo(
    () => unique(records.map((record) => record.section?.name || 'Section not recorded')).sort(),
    [records],
  );
  const dateOptions = useMemo(
    () => unique(records.map((record) => monthKey(inspectionDate(record))).filter(Boolean)),
    [records],
  );

  const search = (values.search ?? '').trim().toLowerCase();
  const filtered = records.filter((record) => {
    const building = record.building?.name || 'Building not recorded';
    const section = record.section?.name || 'Section not recorded';
    const searchText = [
      record.reference,
      building,
      section,
      record.inspectorName,
    ].join(' ').toLowerCase();

    return (
      (!search || searchText.includes(search)) &&
      (!values.building || building === values.building) &&
      (!values.section || section === values.section) &&
      (!values.status || record.status === values.status) &&
      (!values.date || monthKey(inspectionDate(record)) === values.date)
    );
  });

  const toTableRow = (record: ClientRoofingPmRecord) => {
    const building = record.building?.name || 'Building not recorded';
    const section = record.section?.name || 'Section not recorded';
    const date = formatDate(inspectionDate(record));

    const link = (children: React.ReactNode, primary = false) => (
      <CellLink reference={record.reference} primary={primary}>
        {children}
      </CellLink>
    );

    return {
      ...record,
      pmDisplay: link(
        <span className="whitespace-nowrap font-extrabold text-[#12202b]">
          {record.reference}
        </span>,
        true,
      ),
      locationDisplay: link(
        <span className="whitespace-normal font-semibold text-[#12202b]">
          {building} · {section}
          <span className="block text-xs font-medium text-[#6b7a8a] sm:hidden">
            {record.inspectorName || 'Inspector not recorded'} · {date}
          </span>
        </span>,
      ),
      inspectorDisplay: link(
        <span className="font-semibold text-[#12202b]">
          {record.inspectorName || 'Not recorded'}
        </span>,
      ),
      dateDisplay: link(
        <span className="text-[#6b7a8a]">{date}</span>,
      ),
      statusDisplay: link(<LeakStatusBadge status={record.status} />),
    };
  };

  const renderTabContent = (rows: ClientRoofingPmRecord[]) => {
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
              placeholder="Search reference, building or inspector"
              aria-label="Search Roofing PM inspections"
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
              label="Inspection month"
              fieldName="date"
              control={filters.control}
              variant="filter"
              placeholder="Date"
              options={dateOptions}
              className={`${SELECT_STYLES} xl:w-[125px]`}
            />
          </div>
        </Card>

        <div className={`w-full min-w-0 ${TABLE_STYLES}`}>
          <DynamicTable
            tableHeader={[
              'PM NUMBER',
              'BUILDING · SECTION',
              'INSPECTOR',
              'INSPECTION DATE',
              'STATUS',
            ]}
            verifyParam={[
              'pmDisplay',
              'locationDisplay',
              'inspectorDisplay',
              'dateDisplay',
              'statusDisplay',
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
            itemLabel="Roofing PM inspections"
          />
          {rows.length === 0 && (
            <p role="status" className="py-6 text-center text-sm text-[#6b7a8a]">
              No Roofing PM inspections match your search or filters.
            </p>
          )}
        </div>
      </div>
    );
  };

  const tabsConfig = [
    {
      title: 'All',
      count: filtered.length,
      component: renderTabContent(filtered),
    },
    ...STATUSES.map((status) => {
      const rows = filtered.filter((record) => record.status === status);
      return {
        title: status,
        count: rows.length,
        component: renderTabContent(rows),
      };
    }),
  ];

  return <DynamicTabs steps={tabsConfig} onChange={() => setPage(0)} />;
}
