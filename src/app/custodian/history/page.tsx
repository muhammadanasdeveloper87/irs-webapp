'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { FiCheckCircle, FiClock, FiFileText, FiRefreshCw, FiSearch, FiTool, FiDroplet } from 'react-icons/fi';
import Card from '@/client-portal/components/card/Card';
import {
  custodianPortalApi,
  getApiErrorMessage,
  type CustodianBuilding,
  type CustodianHistoryReport,
  type CustodianLeakStatus,
  type CustodianHistoryResponse,
} from '@/services/custodian-portal.service';

const PAGE_SIZE = 6;
type StatusFilter = '' | CustodianLeakStatus;
type DateRange = '30' | '90' | 'all';

const STATUS_TABS: Array<{ label: string; value: StatusFilter }> = [
  { label: 'All', value: '' },
  { label: 'Reported', value: 'Reported' },
  { label: 'In progress', value: 'In progress' },
  { label: 'Awaiting approval', value: 'Awaiting approval' },
  { label: 'Completed', value: 'Completed' },
];

const STATUS_STYLE: Record<CustodianLeakStatus, string> = {
  Reported: 'bg-slate-100 text-slate-700',
  'In progress': 'bg-sky-50 text-sky-700',
  'Awaiting approval': 'bg-amber-50 text-amber-700',
  Completed: 'bg-emerald-50 text-emerald-700',
};

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}

function ReportRow({ report }: { report: CustodianHistoryReport }) {
  const icon = report.status === 'Completed' ? <FiCheckCircle /> : report.status === 'In progress' ? <FiTool /> : report.status === 'Awaiting approval' ? <FiClock /> : <FiDroplet />;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-slate-100 px-4 py-4 last:border-0 sm:grid-cols-[minmax(0,1fr)_140px_130px_140px] sm:px-5">
      <div className="flex min-w-0 items-start gap-3">
        <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-600">{icon}</span>
        <div className="min-w-0">
          <p className="text-sm font-extrabold text-[#12202b]">{report.reference} · Leak</p>
          <p className="mt-1 line-clamp-2 text-xs leading-5 text-[#6b7a8a]">{report.description}</p>
          <p className="mt-1 text-[11px] font-semibold text-slate-400 sm:hidden">{report.section?.name || 'No section'} · {formatDate(report.submittedAt)}</p>
          <p className="mt-1 text-[11px] text-slate-400 sm:hidden">{report.building?.name || 'Building not recorded'}</p>
        </div>
      </div>
      <div className="hidden min-w-0 sm:block"><p className="truncate text-xs font-bold text-slate-700">{report.section?.name || '—'}</p><p className="mt-1 truncate text-[11px] text-slate-400">{report.building?.name || '—'}</p></div>
      <p className="hidden text-xs font-semibold text-slate-500 sm:block">{formatDate(report.submittedAt)}</p>
      <div className="flex flex-col items-end gap-1 sm:items-start"><span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-bold ${STATUS_STYLE[report.status]}`}>{report.status}</span>{report.completedAt && <span className="text-[10px] text-slate-400">Done {formatDate(report.completedAt)}</span>}</div>
    </div>
  );
}

export default function CustodianHistoryPage() {
  const [response, setResponse] = useState<CustodianHistoryResponse | null>(null);
  const [buildings, setBuildings] = useState<CustodianBuilding[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<StatusFilter>('');
  const [sectionId, setSectionId] = useState('');
  const [dateRange, setDateRange] = useState<DateRange>('90');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const sectionOptions = useMemo(() => buildings.flatMap((building) => building.sections.map((section) => ({
    id: section.id,
    label: `${building.name} · ${section.label}`,
  }))), [buildings]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const from = dateRange === 'all' ? undefined : (() => {
        const date = new Date();
        date.setDate(date.getDate() - Number(dateRange));
        const pad = (value: number) => String(value).padStart(2, '0');
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
      })();
      const result = await custodianPortalApi.listHistory({
        page,
        limit: PAGE_SIZE,
        search: search.trim() || undefined,
        status: status || undefined,
        sectionId: sectionId || undefined,
        from,
      });
      setResponse(result);
    } catch (requestError) {
      setResponse(null);
      setError(getApiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [dateRange, page, search, sectionId, status]);

  useEffect(() => {
    let cancelled = false;
    custodianPortalApi.listBuildings().then((result) => {
      if (!cancelled) setBuildings(result.data);
    }).catch(() => {
      if (!cancelled) setBuildings([]);
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { setPage(1); }, [search, status, sectionId, dateRange]);

  const summary = response?.summary;
  const countForTab = (tab: StatusFilter) => {
    if (!summary) return 0;
    if (!tab) return summary.total;
    if (tab === 'Reported') return summary.reported;
    if (tab === 'In progress') return summary.inProgress;
    if (tab === 'Awaiting approval') return summary.awaitingApproval;
    return summary.completed;
  };

  return (
    <main className="mx-auto min-h-screen w-full min-w-0 max-w-[1440px] px-1 pb-10 pt-3 antialiased">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold leading-9 text-[#12202b] sm:text-[30px]">History</h1>
          <p className="mt-1.5 text-sm font-medium text-[#6b7a8a]">All leak reports submitted by your organization.</p>
        </div>
        <Link href="/custodian/report-leak" className="inline-flex h-12 items-center justify-center rounded-full bg-[#007cba] px-6 text-sm font-bold text-white shadow-[0_6px_16px_rgba(0,124,186,0.18)] hover:bg-[#006aa0]">Report a leak</Link>
      </div>

      <section aria-label="Report summary" className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {[
          { label: 'Total reports', value: summary?.total ?? '—', icon: FiFileText },
          { label: 'In progress', value: summary?.inProgress ?? '—', icon: FiTool },
          { label: 'Awaiting approval', value: summary?.awaitingApproval ?? '—', icon: FiClock },
          { label: 'Completed', value: summary?.completed ?? '—', icon: FiCheckCircle },
        ].map(({ label, value, icon: Icon }) => <Card key={label} className="min-w-0 !rounded-[20px] !border-0 !bg-white !p-4 !shadow-[0_6px_20px_rgba(30,60,100,0.07)] sm:!p-5"><div className="flex items-center gap-2.5"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-600"><Icon /></span><h2 className="text-xs font-bold text-[#6b7a8a]">{label}</h2></div><p className="mt-3 text-3xl font-extrabold text-[#12202b]">{value}</p></Card>)}
      </section>

      <Card className="mt-6 !rounded-3xl !border-0 !bg-white !p-3.5 !shadow-[0_6px_20px_rgba(30,60,100,0.07)] sm:!p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_220px_170px]">
          <label className="relative block min-w-0"><FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input type="search" aria-label="Search report history" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search reference or description" className="h-11 w-full rounded-xl border border-slate-100 bg-[#f3f7fa] pl-10 pr-3 text-sm font-medium text-slate-700 outline-none focus:border-sky-300" /></label>
          <select aria-label="Filter by roof section" value={sectionId} onChange={(e) => setSectionId(e.target.value)} className="h-11 w-full rounded-xl border border-slate-100 bg-[#f3f7fa] px-3 text-xs font-semibold text-slate-600"><option value="">All roof sections</option>{sectionOptions.map((section) => <option key={section.id} value={section.id}>{section.label}</option>)}</select>
          <select aria-label="Filter by date range" value={dateRange} onChange={(e) => setDateRange(e.target.value as DateRange)} className="h-11 w-full rounded-xl border border-slate-100 bg-[#f3f7fa] px-3 text-xs font-semibold text-slate-600"><option value="90">Last 90 days</option><option value="30">Last 30 days</option><option value="all">All time</option></select>
        </div>
        <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
          {STATUS_TABS.map((tab) => <button key={tab.label} type="button" onClick={() => setStatus(tab.value)} className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${status === tab.value ? 'bg-[#007cba] text-white' : 'bg-[#f3f7fa] text-slate-600 hover:bg-sky-50'}`}>{tab.label}<span className={`ml-1.5 ${status === tab.value ? 'text-sky-100' : 'text-slate-400'}`}>{countForTab(tab.value)}</span></button>)}
        </div>
      </Card>

      <section className="mt-5 overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-[0_6px_20px_rgba(30,60,100,0.06)]">
        <div className="hidden grid-cols-[minmax(0,1fr)_140px_130px_140px] gap-3 bg-[#f3f7fa] px-5 py-3 text-[10px] font-extrabold tracking-wide text-slate-400 sm:grid"><span>REPORT</span><span>SECTION / BUILDING</span><span>SUBMITTED</span><span>STATUS</span></div>
        {loading ? <div className="space-y-3 p-5" aria-busy="true">{Array.from({ length: 4 }, (_, i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-50" />)}</div>
          : error ? <div className="px-5 py-12 text-center"><p role="alert" className="text-sm font-semibold text-rose-700">{error}</p><button type="button" onClick={() => void load()} className="mt-3 inline-flex items-center gap-2 text-xs font-bold text-sky-700"><FiRefreshCw /> Retry</button></div>
            : !response?.data.length ? <div className="px-5 py-14 text-center"><span className="mx-auto grid size-12 place-items-center rounded-2xl bg-sky-50 text-sky-600"><FiFileText className="size-5" /></span><h2 className="mt-4 text-sm font-extrabold text-[#12202b]">No leak reports found</h2><p className="mt-1 text-xs text-slate-500">Try changing the filters or submit your first leak report.</p></div>
              : response.data.map((report) => <ReportRow key={report.id} report={report} />)}
      </section>

      {response && response.meta.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between gap-3"><p className="text-xs text-slate-500">Page {response.meta.page} of {response.meta.totalPages} · {response.meta.total} reports</p><div className="flex gap-2"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((current) => Math.max(1, current - 1))} className="rounded-full border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 disabled:opacity-40">Previous</button><button type="button" disabled={page >= response.meta.totalPages || loading} onClick={() => setPage((current) => current + 1)} className="rounded-full border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 disabled:opacity-40">Next</button></div></div>
      )}
    </main>
  );
}
