'use client';

import React, { useEffect, useState } from 'react';
import { HiPlus, HiPencilSquare, HiArchiveBox, HiArrowUturnLeft } from 'react-icons/hi2';
import Clientform from '@/components/form-components/Clientform';
import { useJobs } from '@/context/JobsContext';
import {
  clientsApi,
  getApiErrorMessage,
  type ClientFormValues,
  type ClientRecord,
  type ClientServiceType,
} from '@/services/clients.service';

type StatusTab = 'active' | 'archived';

const serviceLabels: Record<ClientServiceType, string> = {
  ROOFING: 'Roofing',
  HVAC: 'HVAC',
  BOTH: 'Roofing + HVAC',
};
const portalLabels: Record<string, string> = {
  ACTIVE: 'Active',
  INVITED: 'Invited',
  NOT_SETUP: 'Not set up',
};

function PortalBadge({ status }: { status: ClientRecord['portalStatus'] }) {
  const tone = status === 'ACTIVE'
    ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
    : status === 'INVITED'
      ? 'bg-amber-50 text-amber-700 border-amber-100'
      : 'bg-sky-50 text-sky-700 border-sky-100';
  return <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${tone}`}>{portalLabels[status]}</span>;
}

export default function ClientsPage() {
  const { showNotification } = useJobs();
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [statusTab, setStatusTab] = useState<StatusTab>('active');
  const [search, setSearch] = useState('');
  const [serviceFilter, setServiceFilter] = useState<ClientServiceType | ''>('');
  const [portalFilter, setPortalFilter] = useState<ClientRecord['portalStatus'] | ''>('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedClient, setSelectedClient] = useState<ClientRecord | null>(null);
  const [requestError, setRequestError] = useState('');
  const [sendingResetLink, setSendingResetLink] = useState(false);
  const pageSize = 10;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setRequestError('');

    clientsApi.list({
      search: search.trim() || undefined,
      status: statusTab,
      services: serviceFilter,
      portalStatus: portalFilter,
      page,
      limit: pageSize,
    })
      .then((response) => {
        if (cancelled) return;
        setClients(response.data);
        setTotal(response.meta.total);
        setTotalPages(response.meta.totalPages);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setRequestError(getApiErrorMessage(error));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [search, serviceFilter, portalFilter, statusTab, page]);

  useEffect(() => { setPage(1); }, [search, serviceFilter, portalFilter, statusTab]);

  const reload = async () => {
    try {
      const response = await clientsApi.list({
        search: search.trim() || undefined,
        status: statusTab,
        services: serviceFilter,
        portalStatus: portalFilter,
        page,
        limit: pageSize,
      });
      setClients(response.data);
      setTotal(response.meta.total);
      setTotalPages(response.meta.totalPages);
      setRequestError('');
    } catch (error) {
      setRequestError(getApiErrorMessage(error));
    }
  };

  const openCreate = () => { setSelectedClient(null); setModalOpen(true); };
  const openEdit = (client: ClientRecord) => { setSelectedClient(client); setModalOpen(true); };
  const closeModal = () => { if (!saving) setModalOpen(false); };

  const handleSave = async (values: ClientFormValues) => {
    setSaving(true);
    try {
      if (selectedClient) {
        await clientsApi.update(selectedClient.id, values);
        showNotification({ status: 'success', title: 'Client updated', message: `${values.name} has been updated.` });
      } else {
        await clientsApi.create(values);
        showNotification({ status: 'success', title: 'Client created', message: `${values.name} has been added.` });
      }
      setModalOpen(false);
      await reload();
    } catch (error) {
      showNotification({ status: 'error', title: 'Save failed', message: getApiErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

    const handleSendResetLink = async () => {
    if (!selectedClient) return;

    setSendingResetLink(true);

    try {
      const result = await clientsApi.sendResetLink(
        selectedClient.id,
      );

      if (!result.sent) {
        showNotification({
          status: 'error',
          title: 'Email not sent',
          message: result.message,
        });
        return;
      }

      showNotification({
        status: 'success',
        title: 'Reset link sent',
        message: result.message,
      });

    } catch (error) {
      showNotification({
        status: 'error',
        title: 'Reset link failed',
        message: getApiErrorMessage(error),
      });
    } finally {
      setSendingResetLink(false);
    }
  };

  const handleArchive = async (client: ClientRecord) => {
    if (!window.confirm(`Archive ${client.name}? Its profile and linked building history will be kept.`)) return;
    try {
      await clientsApi.archive(client.id);
      showNotification({ status: 'success', title: 'Client archived', message: `${client.name} has been archived.` });
      await reload();
    } catch (error) {
      showNotification({ status: 'error', title: 'Archive failed', message: getApiErrorMessage(error) });
    }
  };

  const handleRestore = async (client: ClientRecord) => {
    try {
      await clientsApi.restore(client.id);
      showNotification({ status: 'success', title: 'Client restored', message: `${client.name} is active again.` });
      await reload();
    } catch (error) {
      showNotification({ status: 'error', title: 'Restore failed', message: getApiErrorMessage(error) });
    }
  };

  return (
    <div className="mx-auto min-w-0 max-w-[1400px] space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Clients</h1>
          <p className="mt-1 text-sm font-medium text-slate-500">Manage client organizations, service coverage and portal status.</p>
        </div>
        <button type="button" onClick={openCreate} className="inline-flex items-center justify-center gap-2 rounded-full bg-sky-500 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-sky-600">
          <HiPlus className="size-4" /> Add client
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setStatusTab('active')} className={`rounded-full px-4 py-2 text-sm font-semibold ${statusTab === 'active' ? 'bg-sky-500 text-white' : 'border border-slate-200 bg-white text-slate-600'}`}>
          Active clients{statusTab === 'active' ? ` (${total})` : ''}
        </button>
        <button type="button" onClick={() => setStatusTab('archived')} className={`rounded-full px-4 py-2 text-sm font-semibold ${statusTab === 'archived' ? 'bg-sky-500 text-white' : 'border border-slate-200 bg-white text-slate-600'}`}>
          Archived clients{statusTab === 'archived' ? ` (${total})` : ''}
        </button>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm lg:flex-row">
        <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search organization, contact, email or phone" className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-sky-400 focus:bg-white" />
        <select value={serviceFilter} onChange={(event) => setServiceFilter(event.target.value as ClientServiceType | '')} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700" aria-label="Filter by services">
          <option value="">All services</option><option value="ROOFING">Roofing</option><option value="HVAC">HVAC</option><option value="BOTH">Roofing + HVAC</option>
        </select>
        <select value={portalFilter} onChange={(event) => setPortalFilter(event.target.value as ClientRecord['portalStatus'] | '')} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700" aria-label="Filter by portal status">
          <option value="">All portal statuses</option><option value="ACTIVE">Active</option><option value="INVITED">Invited</option><option value="NOT_SETUP">Not set up</option>
        </select>
      </div>

      {requestError && <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{requestError}<button type="button" onClick={() => void reload()} className="ml-3 font-semibold underline">Retry</button></div>}

      <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead className="bg-slate-50"><tr className="border-b border-slate-100">
              {['CLIENT', 'PRIMARY CONTACT', 'BUILDINGS', 'SERVICES', 'PORTAL', 'ACTIONS'].map((heading) => <th key={heading} className="whitespace-nowrap px-5 py-4 text-[11px] font-bold tracking-wider text-slate-400">{heading}</th>)}
            </tr></thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? <tr><td colSpan={6} className="px-5 py-14 text-center text-sm text-slate-500">Loading clients…</td></tr>
                : clients.length === 0 ? <tr><td colSpan={6} className="px-5 py-14 text-center text-sm text-slate-500">No {statusTab} clients found.</td></tr>
                : clients.map((client) => <tr key={client.id} className="transition hover:bg-slate-50/70">
                  <td className="px-5 py-4"><div className="font-bold text-slate-900">{client.name}</div><div className="mt-1 text-xs text-slate-400">{client.address || 'No address added'}</div></td>
                  <td className="px-5 py-4"><div className="text-sm font-medium text-slate-700">{client.contactName || '—'}</div><div className="mt-1 text-xs text-slate-400">{client.email || client.phone || '—'}</div></td>
                  <td className="px-5 py-4 text-sm font-medium text-slate-700">{client.buildingCount}</td>
                  <td className="px-5 py-4 text-sm text-slate-700">{serviceLabels[client.services]}</td>
                  <td className="px-5 py-4"><PortalBadge status={client.portalStatus} /></td>
                  <td className="px-5 py-4"><div className="flex items-center gap-3">
                    <button type="button" onClick={() => openEdit(client)} className="inline-flex items-center gap-1 text-sm font-semibold text-sky-600 hover:text-sky-700"><HiPencilSquare className="size-4" /> Edit</button>
                    {statusTab === 'active'
                      ? <button type="button" onClick={() => void handleArchive(client)} className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-rose-600"><HiArchiveBox className="size-4" /> Archive</button>
                      : <button type="button" onClick={() => void handleRestore(client)} className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:text-emerald-800"><HiArrowUturnLeft className="size-4" /> Restore</button>}
                  </div></td>
                </tr>)}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-500">{total === 0 ? 'No clients' : `Showing ${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total} clients`}</p>
          <div className="flex items-center gap-2">
            <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((current) => Math.max(1, current - 1))} className="rounded-full border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 disabled:opacity-40">Previous</button>
            <span className="min-w-16 text-center text-xs font-semibold text-slate-500">{totalPages === 0 ? '0 / 0' : `${page} / ${totalPages}`}</span>
            <button type="button" disabled={page >= totalPages || loading} onClick={() => setPage((current) => Math.min(totalPages, current + 1))} className="rounded-full border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 disabled:opacity-40">Next</button>
          </div>
        </div>
      </div>

      {modalOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setModalOpen(false); }}>
        <div role="dialog" aria-modal="true" aria-labelledby="client-form-title" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
          <div className="mb-6"><h2 id="client-form-title" className="text-xl font-bold text-slate-900">{selectedClient ? 'Edit client' : 'Add client'}</h2><p className="mt-1 text-sm text-slate-500">{selectedClient ? 'Update the organization profile.' : 'Create a new client organization.'}</p></div>
          <Clientform key={selectedClient?.id ?? 'new-client'} initialClient={selectedClient} onSubmit={handleSave} onCancel={() => { if (!saving) setModalOpen(false); }} isSubmitting={saving} onSendResetLink={handleSendResetLink} isSendingResetLink={sendingResetLink} />
        </div>
      </div>}
    </div>
  );
}
