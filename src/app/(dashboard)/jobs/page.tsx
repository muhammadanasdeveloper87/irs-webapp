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
import JobsForm, { JobBuildingOption, JobClientOption, JobHvacUnitOption, JobRoofSectionOption, JobTechnicianOption } from '@/components/form-components/JobsForm';
import { useJobs, jobTypes, jobStatuses } from '@/context/JobsContext';
import { buildingsApi } from '@/services/buildings.service';
import { clientsApi } from '@/services/clients.service';
import { roofSectionsApi } from '@/services/roof-sections.service';
import { hvacUnitsApi } from '@/services/hvac-units.service';
import { teamApi } from '@/services/team.service';
import { jobsApi, JobCreateValues, JobRecord, getApiErrorMessage } from '@/services/jobs.service';
import { HiPlus } from 'react-icons/hi2';
import { TbClipboardText } from 'react-icons/tb';
import { AUTH_SESSION_KEY, parseSessionUser } from '@/utils/authSession';

interface FilterFormInputs { status: string; assignee: string; client: string; assignment: string; }
const ROWS_PER_PAGE = 7;

export default function JobsPage() {
  const router = useRouter();
  const { showNotification } = useJobs();
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [archivedJobs, setArchivedJobs] = useState<JobRecord[]>([]);
  const [buildingOptions, setBuildingOptions] = useState<JobBuildingOption[]>([]);
  const [clientOptions, setClientOptions] = useState<JobClientOption[]>([]);
  const [roofSectionOptions, setRoofSectionOptions] = useState<JobRoofSectionOption[]>([]);
  const [hvacUnitOptions, setHvacUnitOptions] = useState<JobHvacUnitOption[]>([]);
  const [teamMemberOptions, setTeamMemberOptions] = useState<JobTechnicianOption[]>([]);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [isArchivedView, setIsArchivedView] = useState(false);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [requestError, setRequestError] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    try {
      const role = parseSessionUser(window.sessionStorage.getItem(AUTH_SESSION_KEY))?.role;
      setIsAdmin(role === 'Admin');
    } catch { setIsAdmin(false); }
  }, []);

  const filters = useForm<FilterFormInputs>({ defaultValues: { status: '', assignee: '', client: '', assignment: '' } });
  const filterValues = useWatch({ control: filters.control });

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setRequestError('');
    try {
      const active = await jobsApi.listAll(false);
      setJobs(active);
      // The Admin Portal owns the archive view. A non-admin session gets a 403,
      // so the view remains opt-in and does not block active jobs from loading.
      try { setArchivedJobs(await jobsApi.listAll(true)); }
      catch { setArchivedJobs([]); }
    } catch (error) {
      setRequestError(getApiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadFormOptions = useCallback(async () => {
    try {
      if (parseSessionUser(window.sessionStorage.getItem(AUTH_SESSION_KEY))?.role !== 'Admin') return;
      const [buildings, clients, sections, units, members] = await Promise.all([
        buildingsApi.list({ status: 'active', page: 1, limit: 100 }),
        clientsApi.list({ status: 'active', page: 1, limit: 100 }),
        roofSectionsApi.list({ status: 'active', page: 1, limit: 100 }),
        hvacUnitsApi.list({ status: 'active', page: 1, limit: 100 }),
        teamApi.list('active').catch(() => ({ data: [] })),
      ]);
      setBuildingOptions(buildings.data.map((building) => ({
        label: building.address ? `${building.name} — ${building.address}` : building.name,
        value: building.id,
        clientId: building.clientId,
        buildingType: building.type,
      })));
      setClientOptions(clients.data.map((client) => ({ label: client.name, value: client.id })));
      setRoofSectionOptions(sections.data.map((section) => ({
        label: `${section.label} · ${section.building.name}`,
        value: section.id,
        buildingId: section.building.id,
      })));
      setHvacUnitOptions(units.data.map((unit) => ({
        label: `${unit.name} · ${unit.building.name}`,
        value: unit.id,
        buildingId: unit.buildingId,
      })));
      setTeamMemberOptions(members.data
        .filter((member) => member.role === 'Technician' && member.activeStatus === 'Active')
        .map((member) => ({ label: member.name, value: member.id })));
    } catch (error) {
      setRequestError(getApiErrorMessage(error));
    }
  }, []);

  useEffect(() => { void loadJobs(); void loadFormOptions(); }, [loadJobs, loadFormOptions]);
  useEffect(() => { setPage(0); }, [query, filterValues.status, filterValues.assignee, filterValues.client, filterValues.assignment, isArchivedView]);

  const sourceJobs = isArchivedView ? archivedJobs : jobs;
  const assignees = useMemo(() => {
    const unique = new Map<string, string>();
    sourceJobs.forEach((job) => job.assigned.forEach((member) => { if (member.id) unique.set(member.id, member.name); }));
    return [...unique.entries()].map(([value, label]) => ({ value, label }));
  }, [sourceJobs]);
  const clients = useMemo(() => {
    const unique = new Map<string, string>();
    sourceJobs.forEach((job) => { if (job.clientId) unique.set(job.clientId, job.client); });
    return [...unique.entries()].map(([value, label]) => ({ value, label }));
  }, [sourceJobs]);

  const baseFiltered = useMemo(() => sourceJobs.filter((job) => {
    const matchesStatus = !filterValues.status || job.status === filterValues.status;
    const matchesAssignee = !filterValues.assignee || job.assigned.some((member) => member.id === filterValues.assignee);
    const matchesClient = !filterValues.client || job.clientId === filterValues.client;
    const matchesAssignment = !filterValues.assignment || (filterValues.assignment === 'all-team' ? job.isAllTeam : !job.isAllTeam);
    const matchesQuery = !query || `${job.reference} ${job.client} ${job.location} ${job.type} ${job.projectName}`.toLowerCase().includes(query.toLowerCase());
    return matchesStatus && matchesAssignee && matchesClient && matchesAssignment && matchesQuery;
  }), [sourceJobs, filterValues.status, filterValues.assignee, filterValues.client, filterValues.assignment, query]);

  const handleCreateJob = async (values: JobCreateValues, photos: File[]) => {
    setCreating(true);
    try {
      const created = await jobsApi.create(values);
      let photoUploadFailed = false;
      if (photos.length > 0) {
        try { await jobsApi.uploadPhotos(created.reference, photos, 'REPORT'); }
        catch { photoUploadFailed = true; }
      }
      setCreateOpen(false);
      setPage(0);
      await loadJobs();
      showNotification({
        status: photoUploadFailed ? 'warning' : 'success',
        title: photoUploadFailed ? 'Job created; photo upload failed' : 'Job created',
        message: photoUploadFailed ? `${created.reference} was saved, but its photos could not be uploaded. Open Job Details to retry.` : `${created.reference} was created in ${created.isAllTeam ? 'All Team' : 'the selected assignments'}.`,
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
    const tableRows = pagedRows.map((job) => ({
      ...job,
      assignedDisplay: job.isAllTeam ? <span className="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700">All Team</span> : job.assigned.map((member) => member.name).join(', '),
    }));

    return (
      <div className="space-y-6">
        <Card padding="p-0" className="border-0 shadow-none bg-transparent">
          <FilterBar placeholder="Search by reference, client, building" value={query} handleChange={(value) => { setQuery(value); setPage(0); }}>
            <SelectFields label="Status" fieldName="status" control={filters.control} variant="filter" placeholder="Status" options={jobStatuses.map((value) => ({ label: value, value }))} />
            <SelectFields label="Assignee" fieldName="assignee" control={filters.control} variant="filter" placeholder="Assignee" options={assignees} />
            <SelectFields label="Client" fieldName="client" control={filters.control} variant="filter" placeholder="Client" options={clients} />
            <SelectFields label="Assignment" fieldName="assignment" control={filters.control} variant="filter" placeholder="All Team / assigned" options={[{ label: 'All Team', value: 'all-team' }, { label: 'Assigned workers', value: 'assigned' }]} />
          </FilterBar>
        </Card>
        {requestError && <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{requestError}<button type="button" onClick={() => { void loadJobs(); void loadFormOptions(); }} className="ml-3 font-semibold underline">Retry</button></div>}
        <DynamicTable
          tableHeader={['REFERENCE', 'TYPE', 'LOCATION', 'ASSIGNED', 'STATUS', 'UPDATED']}
          verifyParam={['reference', 'type', 'location', 'assignedDisplay', 'status', 'updated']}
          data={tableRows}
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
          <p className="mt-1 text-sm text-slate-500 font-medium">Shared team queue · Managers and Technicians claim their own role slots</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && <ActionButton label={isArchivedView ? 'Active jobs' : 'Archived'} variant="secondary" className="rounded-full shadow-sm" onClick={() => setIsArchivedView((current) => !current)} />}
          {!isArchivedView && isAdmin && (
            <ModalButton open={createOpen} setOpen={setCreateOpen} title="Quick Create Job" trigger={<ActionButton icon={<TbClipboardText className="size-6" />} label="Quick create" className="shadow-md" />}>
              <JobsForm
                buildingOptions={buildingOptions}
                clientOptions={clientOptions}
                roofSectionOptions={roofSectionOptions}
                hvacUnitOptions={hvacUnitOptions}
                teamMemberOptions={teamMemberOptions}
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
