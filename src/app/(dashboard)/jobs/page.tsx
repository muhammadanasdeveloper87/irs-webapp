'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useRouter } from 'next/navigation';
import DynamicTabs from '@/components/DynamicTabs/DynamicTabs';
import FilterBar from '@/components/filterBar/filterBar';
import Card from '@/components/card/Card';
import SelectFields from '@/components/SelectFields';
import ModalButton from '@/components/modalButton/modalButton';
import ActionButton from '@/components/actionButton';
import DynamicTable from '@/components/DynamicTable/DynamicTable';
import JobsForm, { JobBuildingOption, JobClientOption } from '@/components/form-components/JobsForm';
import { useJobs, jobTypes, jobStatuses } from '@/context/JobsContext';
import { buildingsApi } from '@/services/buildings.service';
import { clientsApi } from '@/services/clients.service';
import { jobsApi, JobCreateValues, JobRecord, getApiErrorMessage } from '@/services/jobs.service';
import { HiPlus } from 'react-icons/hi2';
import { TbClipboardText } from 'react-icons/tb';

interface FilterFormInputs {
  status: string;
  assignee: string;
  client: string;
}

const ROWS_PER_PAGE = 7;

export default function JobsPage() {
  const router = useRouter();
  const { showNotification } = useJobs();
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [archivedJobs, setArchivedJobs] = useState<JobRecord[]>([]);
  const [buildingOptions, setBuildingOptions] = useState<JobBuildingOption[]>([]);
  const [clientOptions, setClientOptions] = useState<JobClientOption[]>([]);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [isArchivedView, setIsArchivedView] = useState(false);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [requestError, setRequestError] = useState('');

  const filters = useForm<FilterFormInputs>({ defaultValues: { status: '', assignee: '', client: '' } });
  const filterValues = useWatch({ control: filters.control });

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setRequestError('');
    try {
      const [active, archived] = await Promise.all([
        jobsApi.listAll(false),
        jobsApi.listAll(true),
      ]);
      setJobs(active);
      setArchivedJobs(archived);
    } catch (error) {
      setRequestError(getApiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadJobs();
    let cancelled = false;
    Promise.all([
      buildingsApi.list({ status: 'active', page: 1, limit: 100 }),
      clientsApi.list({ status: 'active', page: 1, limit: 100 }),
    ]).then(([buildingResponse, clientResponse]) => {
      if (cancelled) return;
      setBuildingOptions(buildingResponse.data.map((building) => ({
        label: building.address ? `${building.name} — ${building.address}` : building.name,
        value: building.id,
        clientId: building.clientId,
      })));
      setClientOptions(clientResponse.data.map((client) => ({ label: client.name, value: client.id })));
    }).catch((error) => {
      if (!cancelled) setRequestError(getApiErrorMessage(error));
    });
    return () => { cancelled = true; };
  }, [loadJobs]);

  useEffect(() => { setPage(0); }, [query, filterValues.status, filterValues.assignee, filterValues.client, isArchivedView]);

  const sourceJobs = isArchivedView ? archivedJobs : jobs;
  const assignees = useMemo(() => {
    const unique = new Map<string, string>();
    sourceJobs.forEach((job) => job.assigned.forEach((member) => {
      if (member.id) unique.set(member.id, member.name);
    }));
    return [...unique.entries()].map(([value, label]) => ({ value, label }));
  }, [sourceJobs]);

  const clients = useMemo(() => {
    const unique = new Map<string, string>();
    sourceJobs.forEach((job) => unique.set(job.clientId, job.client));
    return [...unique.entries()].map(([value, label]) => ({ value, label }));
  }, [sourceJobs]);

  const baseFiltered = useMemo(() => sourceJobs.filter((job) => {
    const matchesStatus = !filterValues.status || job.status === filterValues.status;
    const matchesAssignee = !filterValues.assignee || job.assigned.some((member) => member.id === filterValues.assignee);
    const matchesClient = !filterValues.client || job.clientId === filterValues.client;
    const matchesQuery = !query || `${job.reference} ${job.client} ${job.location} ${job.type} ${job.projectName}`.toLowerCase().includes(query.toLowerCase());
    return matchesStatus && matchesAssignee && matchesClient && matchesQuery;
  }), [sourceJobs, filterValues.status, filterValues.assignee, filterValues.client, query]);

  const handleCreateJob = async (values: JobCreateValues, photos: File[]) => {
    setCreating(true);
    try {
      const created = await jobsApi.create(values);
      let photoUploadFailed = false;
      if (photos.length > 0) {
        try {
          await jobsApi.uploadPhotos(created.reference, photos, 'REPORT');
        } catch {
          photoUploadFailed = true;
        }
      }
      setCreateOpen(false);
      setPage(0);
      await loadJobs();
      showNotification({
        status: photoUploadFailed ? 'warning' : 'success',
        title: photoUploadFailed ? 'Job created; photo upload failed' : 'Job created',
        message: photoUploadFailed
          ? `${created.reference} was saved, but its photos could not be uploaded. Open the job details to retry.`
          : `${created.reference} was added to the jobs list${photos.length ? ' with photos' : ''}.`,
      });
    } catch (error) {
      showNotification({ status: 'error', title: 'Job creation failed', message: getApiErrorMessage(error) });
      throw error;
    } finally {
      setCreating(false);
    }
  };

  const handleRestore = async (job: JobRecord) => {
    try {
      await jobsApi.restore(job.reference);
      showNotification({ status: 'success', title: 'Job restored', message: `${job.reference} is active again.` });
      await loadJobs();
    } catch (error) {
      showNotification({ status: 'error', title: 'Restore failed', message: getApiErrorMessage(error) });
    }
  };

  const renderTabContent = (rows: JobRecord[]) => {
    const pagedRows = rows.slice(page * ROWS_PER_PAGE, page * ROWS_PER_PAGE + ROWS_PER_PAGE);
    const ActionButtons = ({ id }: { id: JobRecord }) => (
      <div className="flex items-center justify-end gap-2">
        <ActionButton label="Open" variant="link" className="text-sm font-semibold" onClick={() => router.push(`/jobs/${id.reference}`)} />
        {isArchivedView && <ActionButton label="Restore" variant="secondary" className="rounded-full text-xs" onClick={() => void handleRestore(id)} />}
      </div>
    );

    return (
      <div className="space-y-6">
        <Card padding="p-0" className="border-0 shadow-none bg-transparent">
          <FilterBar placeholder="Search by reference, client, building" value={query} handleChange={(value) => { setQuery(value); setPage(0); }}>
            <SelectFields label="Status" fieldName="status" control={filters.control} variant="filter" placeholder="Status" options={jobStatuses.map((value) => ({ label: value, value }))} />
            <SelectFields label="Assignee" fieldName="assignee" control={filters.control} variant="filter" placeholder="Assignee" options={assignees} />
            <SelectFields label="Client" fieldName="client" control={filters.control} variant="filter" placeholder="Client" options={clients} />
          </FilterBar>
        </Card>

        {requestError && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            {requestError}
            <button type="button" onClick={() => void loadJobs()} className="ml-3 font-semibold underline">Retry</button>
          </div>
        )}

        <DynamicTable
          tableHeader={['REFERENCE', 'TYPE', 'LOCATION', 'ASSIGNED', 'STATUS', 'UPDATED']}
          verifyParam={['reference', 'type', 'location', 'assigned', 'status', 'updated']}
          data={pagedRows}
          Action={ActionButtons}
          count={rows.length}
          page={page}
          rowsPerPage={ROWS_PER_PAGE}
          onPageChange={setPage}
          fetchList={() => { void loadJobs(); }}
          isLoading={loading}
          itemLabel="jobs"
        />
        {!loading && rows.length === 0 && <p className="px-4 py-8 text-center text-sm text-slate-500">No {isArchivedView ? 'archived' : 'active'} jobs found.</p>}
      </div>
    );
  };

  const tabsConfig = ['All', ...jobTypes].map((type) => ({
    title: type,
    count: sourceJobs.filter((job) => type === 'All' || job.type === type).length,
    component: renderTabContent(type === 'All' ? baseFiltered : baseFiltered.filter((job) => job.type === type)),
  }));

  return (
    <div className="mx-auto min-w-0 max-w-[1400px] p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Jobs</h1>
          <p className="mt-1 text-sm text-slate-500 font-medium">All jobs across Roofing and HVAC</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <ActionButton
            label={isArchivedView ? 'Active jobs' : 'Archived'}
            variant="secondary"
            className="rounded-full shadow-sm"
            onClick={() => setIsArchivedView((current) => !current)}
          />
          {!isArchivedView && (
            <ModalButton
              open={createOpen}
              setOpen={setCreateOpen}
              title="Quick Create Job"
              trigger={<ActionButton icon={<TbClipboardText className="size-6" />} label="Quick create" className="shadow-md" />}
            >
              <JobsForm
                buildingOptions={buildingOptions}
                clientOptions={clientOptions}
                onSubmit={handleCreateJob}
                setCreateOpen={setCreateOpen}
                isSubmitting={creating}
              />
            </ModalButton>
          )}
        </div>
      </div>
      <DynamicTabs steps={tabsConfig} onChange={() => setPage(0)} />
    </div>
  );
}
