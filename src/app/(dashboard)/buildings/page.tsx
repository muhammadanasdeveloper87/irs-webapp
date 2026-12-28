'use client';

import { useEffect, useState } from 'react';
import { HiArrowLeft, HiArrowUturnLeft, HiArchiveBox, HiPencilSquare, HiPlus } from 'react-icons/hi2';
import BuildingForm from '@/components/form-components/BuildingForm';
import { authApi, type ApiRole } from '@/services/auth.service';
import { clientsApi, type ClientRecord } from '@/services/clients.service';
import {
  buildingsApi,
  getApiErrorMessage,
  type BuildingFormValues,
  type BuildingRecord,
  type BuildingType,
} from '@/services/buildings.service';
import { useJobs } from '@/context/JobsContext';

type StatusTab = 'active' | 'archived';

const buildingTypeLabels: Record<BuildingType, string> = {
  ROOFING: 'Roofing',
  HVAC: 'HVAC',
  BOTH: 'Roofing + HVAC',
};

const warrantyLabels = {
  ALL: 'All roof sections covered',
  SOME: 'Partial coverage',
  NONE: 'No coverage recorded',
} as const;

function BuildingTypeBadge({ type }: { type: BuildingType }) {
  return <span className="inline-flex whitespace-nowrap rounded-full border border-sky-100 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700">{buildingTypeLabels[type]}</span>;
}

function formatArea(value: number): string {
  return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(value)} sq ft`;
}

export default function BuildingsPage() {
  const { showNotification } = useJobs();
  const [buildings, setBuildings] = useState<BuildingRecord[]>([]);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [userRole, setUserRole] = useState<ApiRole | null>(null);
  const [statusTab, setStatusTab] = useState<StatusTab>('active');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<BuildingType | ''>('');
  const [clientFilter, setClientFilter] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedBuilding, setSelectedBuilding] = useState<BuildingRecord | null>(null);
  const [detailBuilding, setDetailBuilding] = useState<BuildingRecord | null>(null);
  const [requestError, setRequestError] = useState('');
  const [clientLoadError, setClientLoadError] = useState('');
  const pageSize = 10;
  const isAdmin = userRole === 'ADMIN';

  useEffect(() => {
    let cancelled = false;
    authApi.me()
      .then(({ user }) => { if (!cancelled) setUserRole(user.role); })
      .catch(() => { if (!cancelled) setUserRole(null); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    clientsApi.list({ status: 'active', page: 1, limit: 100 })
      .then((response) => { if (!cancelled) setClients(response.data); })
      .catch((error: unknown) => { if (!cancelled) setClientLoadError(getApiErrorMessage(error)); });
    return () => { cancelled = true; };
  }, [isAdmin]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setRequestError('');

    buildingsApi.list({
      search: search.trim() || undefined,
      status: statusTab,
      type: typeFilter,
      clientId: isAdmin ? clientFilter : undefined,
      page,
      limit: pageSize,
    })
      .then((response) => {
        if (cancelled) return;
        setBuildings(response.data);
        setTotal(response.meta.total);
        setTotalPages(response.meta.totalPages);
      })
      .catch((error: unknown) => {
        if (!cancelled) setRequestError(getApiErrorMessage(error));
      })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [search, statusTab, typeFilter, clientFilter, page, isAdmin]);

  useEffect(() => { setPage(1); }, [search, statusTab, typeFilter, clientFilter]);


  const activeTab = statusTab === 'active';
  const reload = async () => {
    try {
      const response = await buildingsApi.list({
        search: search.trim() || undefined,
        status: statusTab,
        type: typeFilter,
        clientId: isAdmin ? clientFilter : undefined,
        page,
        limit: pageSize,
      });
      setBuildings(response.data);
      setTotal(response.meta.total);
      setTotalPages(response.meta.totalPages);
      if (detailBuilding) {
        const refreshed = response.data.find((building) => building.id === detailBuilding.id);
        if (refreshed) setDetailBuilding(refreshed);
      }
      setRequestError('');
    } catch (error) {
      setRequestError(getApiErrorMessage(error));
    }
  };

  const openCreate = () => { setSelectedBuilding(null); setModalOpen(true); };
  const openEdit = (building: BuildingRecord) => { setSelectedBuilding(building); setModalOpen(true); };
  const closeModal = () => { if (!saving) setModalOpen(false); };

  const handleSave = async (values: BuildingFormValues, images: File[] = []) => {
    setSaving(true);
    try {
      if (selectedBuilding) {
        const updated = await buildingsApi.update(selectedBuilding.id, values);
        if (images.length) await buildingsApi.uploadImages(updated.id, images);
        const latest = images.length ? await buildingsApi.get(updated.id) : updated;
        setBuildings((current) => current.map((building) => building.id === latest.id ? latest : building));
        setDetailBuilding((current) => current?.id === latest.id ? latest : current);
        showNotification({ status: 'success', title: 'Building updated', message: `${latest.name} has been updated.` });
      } else {
        const created = await buildingsApi.create(values);
        if (images.length) await buildingsApi.uploadImages(created.id, images);
        showNotification({ status: 'success', title: 'Building created', message: `${created.name} has been added.` });
        setStatusTab('active');
        setSearch('');
        setTypeFilter('');
        setClientFilter('');
        setPage(1);
      }
      setModalOpen(false);
      await reload();
    } catch (error) {
      showNotification({ status: 'error', title: 'Save failed', message: getApiErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async (building: BuildingRecord) => {
    if (!window.confirm(`Archive ${building.name}? Its roof sections and linked history will be retained.`)) return;
    try {
      await buildingsApi.archive(building.id);
      showNotification({ status: 'success', title: 'Building archived', message: `${building.name} has been archived.` });
      if (detailBuilding?.id === building.id) setDetailBuilding(null);
      await reload();
    } catch (error) {
      showNotification({ status: 'error', title: 'Archive failed', message: getApiErrorMessage(error) });
    }
  };

  const handleRestore = async (building: BuildingRecord) => {
    try {
      await buildingsApi.restore(building.id);
      if (detailBuilding?.id === building.id) setDetailBuilding(null);
      showNotification({ status: 'success', title: 'Building restored', message: `${building.name} is active again.` });
      await reload();
    } catch (error) {
      showNotification({ status: 'error', title: 'Restore failed', message: getApiErrorMessage(error) });
    }
  };

  if (detailBuilding) {
    return (
      <div className="mx-auto min-w-0 max-w-[1400px] space-y-6 p-4 sm:p-6 lg:p-8">
        <button type="button" onClick={() => setDetailBuilding(null)} className="inline-flex items-center gap-2 text-sm font-semibold text-sky-600 hover:text-sky-700">
          <HiArrowLeft className="size-4" /> Back to buildings
        </button>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">{detailBuilding.name}</h1>
            <p className="mt-1 text-sm font-medium text-slate-500">{detailBuilding.address || 'No address added'} · {detailBuilding.client?.name || 'No client assigned'}</p>
            <div className="mt-3"><BuildingTypeBadge type={detailBuilding.type} /></div>
          </div>
          {isAdmin && <div className="flex flex-wrap gap-2">
            {detailBuilding.archivedAt ? <button type="button" onClick={() => void handleRestore(detailBuilding)} className="inline-flex items-center gap-2 rounded-full border border-emerald-200 px-4 py-2.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-50"><HiArrowUturnLeft className="size-4" /> Restore building</button> : <><button type="button" onClick={() => openEdit(detailBuilding)} className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"><HiPencilSquare className="size-4" /> Edit building</button><button type="button" onClick={() => void handleArchive(detailBuilding)} className="inline-flex items-center gap-2 rounded-full border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-50"><HiArchiveBox className="size-4" /> Archive</button></>}
          </div>}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Roof sections</p><p className="mt-2 text-2xl font-bold text-slate-900">{detailBuilding.roofSectionCount}</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Total roof area</p><p className="mt-2 text-2xl font-bold text-slate-900">{formatArea(detailBuilding.totalRoofAreaSqFt)}</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">HVAC units</p><p className="mt-2 text-2xl font-bold text-slate-900">{detailBuilding.hvacUnitCount}</p></div>
        </div>

        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-bold text-slate-900">Roof sections</h2><p className="mt-1 text-xs text-slate-500">Warranty summary: {warrantyLabels[detailBuilding.warrantySummary]}</p></div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50"><tr>{['SECTION', 'AREA', 'MEMBRANE', 'CONDITION', 'WARRANTY'].map((heading) => <th key={heading} className="whitespace-nowrap px-5 py-3 text-[11px] font-bold tracking-wide text-slate-400">{heading}</th>)}</tr></thead>
              <tbody className="divide-y divide-slate-100">
                {detailBuilding.roofSections.length === 0
                  ? <tr><td colSpan={5} className="px-5 py-12 text-center text-sm text-slate-500">No roof sections have been recorded for this building yet.</td></tr>
                  : detailBuilding.roofSections.map((section) => <tr key={section.id}>
                    <td className="px-5 py-4 text-sm font-semibold text-slate-800">{section.label}</td>
                    <td className="px-5 py-4 text-sm text-slate-600">{section.squareFeet === null ? '—' : formatArea(section.squareFeet)}</td>
                    <td className="px-5 py-4 text-sm text-slate-600">{section.membrane || '—'}</td>
                    <td className="px-5 py-4 text-sm text-slate-600">{section.condition || '—'}</td>
                    <td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${section.warranty ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{section.warranty ? 'Covered' : 'Not covered'}</span></td>
                  </tr>)}
              </tbody>
            </table>
          </div>
        </section>
        <p className="text-xs text-slate-400">Roof section and HVAC equipment editing are handled in their respective management modules.</p>

        {modalOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setModalOpen(false); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="building-form-title" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <div className="mb-6"><h2 id="building-form-title" className="text-xl font-bold text-slate-900">Edit building</h2><p className="mt-1 text-sm text-slate-500">Update this building&apos;s details and client assignment.</p></div>
            {clientLoadError && <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Client options could not be loaded: {clientLoadError}</p>}
            <BuildingForm initialBuilding={selectedBuilding} clients={clients} onSubmit={handleSave} onCancel={closeModal} isSubmitting={saving} />
          </div>
        </div>}
      </div>
    );
  }

  return (
    <div className="mx-auto min-w-0 max-w-[1400px] space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Buildings</h1>
          <p className="mt-1 text-sm font-medium text-slate-500">Manage building profiles, client assignments and property records.</p>
        </div>
        {isAdmin && <button type="button" onClick={openCreate} className="inline-flex items-center justify-center gap-2 rounded-full bg-sky-500 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-sky-600"><HiPlus className="size-4" /> Add building</button>}
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setStatusTab('active')} className={`rounded-full px-4 py-2 text-sm font-semibold ${activeTab ? 'bg-sky-500 text-white' : 'border border-slate-200 bg-white text-slate-600'}`}>Active buildings{activeTab ? ` (${total})` : ''}</button>
        {isAdmin && <button type="button" onClick={() => setStatusTab('archived')} className={`rounded-full px-4 py-2 text-sm font-semibold ${!activeTab ? 'bg-sky-500 text-white' : 'border border-slate-200 bg-white text-slate-600'}`}>Archived buildings{!activeTab ? ` (${total})` : ''}</button>}
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm lg:flex-row">
        <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search building, address or client" className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-sky-400 focus:bg-white" />
        <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value as BuildingType | '')} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700" aria-label="Filter by building type">
          <option value="">All service types</option><option value="ROOFING">Roofing</option><option value="HVAC">HVAC</option><option value="BOTH">Roofing + HVAC</option>
        </select>
        {isAdmin && <select value={clientFilter} onChange={(event) => setClientFilter(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700" aria-label="Filter by client">
          <option value="">All clients</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
        </select>}
      </div>

      {requestError && <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{requestError}<button type="button" onClick={() => void reload()} className="ml-3 font-semibold underline">Retry</button></div>}

      <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead className="bg-slate-50"><tr className="border-b border-slate-100">
              {['BUILDING', 'CLIENT', 'SERVICE TYPE', 'ROOF SECTIONS', 'ROOF AREA', 'ACTIONS'].map((heading) => <th key={heading} className="whitespace-nowrap px-5 py-4 text-[11px] font-bold tracking-wider text-slate-400">{heading}</th>)}
            </tr></thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? <tr><td colSpan={6} className="px-5 py-14 text-center text-sm text-slate-500">Loading buildings…</td></tr>
                : buildings.length === 0 ? <tr><td colSpan={6} className="px-5 py-14 text-center text-sm text-slate-500">No {statusTab} buildings found.</td></tr>
                  : buildings.map((building) => <tr key={building.id} className="transition hover:bg-slate-50/70">
                    <td className="px-5 py-4"><button type="button" onClick={() => setDetailBuilding(building)} className="text-left font-bold text-sky-700 hover:text-sky-800">{building.name}</button><div className="mt-1 text-xs text-slate-400">{building.address || 'No address added'}</div></td>
                    <td className="px-5 py-4 text-sm font-medium text-slate-700">{building.client?.name || 'Unassigned'}</td>
                    <td className="px-5 py-4"><BuildingTypeBadge type={building.type} /></td>
                    <td className="px-5 py-4 text-sm text-slate-700">{building.roofSectionCount}</td>
                    <td className="px-5 py-4 text-sm text-slate-700">{formatArea(building.totalRoofAreaSqFt)}</td>
                    <td className="px-5 py-4"><div className="flex items-center gap-3">
                      <button type="button" onClick={() => setDetailBuilding(building)} className="text-sm font-semibold text-sky-600 hover:text-sky-700">View</button>
                      {isAdmin && <>
                        {activeTab
                          ? <><button type="button" onClick={() => openEdit(building)} className="inline-flex items-center gap-1 text-sm font-semibold text-slate-600 hover:text-sky-700"><HiPencilSquare className="size-4" /> Edit</button><button type="button" onClick={() => void handleArchive(building)} className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-rose-600"><HiArchiveBox className="size-4" /> Archive</button></>
                          : <button type="button" onClick={() => void handleRestore(building)} className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:text-emerald-800"><HiArrowUturnLeft className="size-4" /> Restore</button>}
                      </>}
                    </div></td>
                  </tr>)}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-500">{total === 0 ? 'No buildings' : `Showing ${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total} buildings`}</p>
          <div className="flex items-center gap-2">
            <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((current) => Math.max(1, current - 1))} className="rounded-full border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 disabled:opacity-40">Previous</button>
            <span className="min-w-16 text-center text-xs font-semibold text-slate-500">{totalPages === 0 ? '0 / 0' : `${page} / ${totalPages}`}</span>
            <button type="button" disabled={page >= totalPages || loading} onClick={() => setPage((current) => Math.min(totalPages, current + 1))} className="rounded-full border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 disabled:opacity-40">Next</button>
          </div>
        </div>
      </div>

      {modalOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setModalOpen(false); }}>
        <div role="dialog" aria-modal="true" aria-labelledby="building-form-title" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
          <div className="mb-6"><h2 id="building-form-title" className="text-xl font-bold text-slate-900">{selectedBuilding ? 'Edit building' : 'Add building'}</h2><p className="mt-1 text-sm text-slate-500">{selectedBuilding ? 'Update this building profile.' : 'Create a building and optionally link it to an active client.'}</p></div>
          {clientLoadError && <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Client options could not be loaded: {clientLoadError}</p>}
          <BuildingForm initialBuilding={selectedBuilding} clients={clients} onSubmit={handleSave} onCancel={closeModal} isSubmitting={saving} />
        </div>
      </div>}
    </div>
  );
}
