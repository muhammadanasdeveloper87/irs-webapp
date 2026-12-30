'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { HiPlus, HiChevronLeft } from 'react-icons/hi2';
import DynamicTabs from '@/components/DynamicTabs/DynamicTabs';
import DynamicTable from '@/components/DynamicTable/DynamicTable';
import FilterBar from '@/components/filterBar/filterBar';
import Card from '@/components/card/Card';
import InputFields from '@/components/InputFields';
import SelectFields from '@/components/SelectFields';
import ModalButton from '@/components/modalButton/modalButton';
import ActionButton from '@/components/actionButton';
import ButtonContainer from '@/components/buttonContainer';
import Badge from '@/components/Badge';
import { useJobs } from '@/context/JobsContext';
import cn from '@/components/cn';
import { teamApi } from '@/services/team.service';
import { jobsApi, type JobRecord } from '@/services/jobs.service';
import type { AddMemberInputs, TeamFilterInputs, TeamMemberItem, TeamRole } from '@/types/Team';
import { getApiErrorMessage } from '@/services/auth.service';

const ROWS_PER_PAGE = 5;
const roleOptions = [
  { label: 'Technician', value: 'Technician' },
  { label: 'Manager', value: 'Manager' },
];
const statusOptions = [
  { label: 'On duty', value: 'On duty' },
  { label: 'Off today', value: 'Off today' },
  { label: 'Inactive', value: 'Inactive' },
];

const MemberStatusBadge = ({ value }: { value: string }) => {
  let colorClass = 'bg-slate-100 text-slate-600 border border-slate-200/60';
  if (value === 'On duty') colorClass = 'bg-emerald-50 text-emerald-600 border border-emerald-100';
  else if (value === 'Off today') colorClass = 'bg-amber-50 text-amber-600 border border-amber-100';
  else if (value === 'Admin') colorClass = 'bg-sky-50 text-sky-600 border border-sky-100';
  else if (value === 'Inactive') colorClass = 'bg-slate-100 text-slate-500 border border-slate-200';
  return (
    <span className={cn('inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold', colorClass)}>
      {value}
    </span>
  );
};

export default function TeamPage() {
  const { showNotification } = useJobs();
  const [members, setMembers] = useState<TeamMemberItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [requestError, setRequestError] = useState('');
  const [saving, setSaving] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [inviteLink, setInviteLink] = useState('');
  const [detailFirstName, setDetailFirstName] = useState('');
  const [detailLastName, setDetailLastName] = useState('');
  const [detailPhone, setDetailPhone] = useState('');
  const [detailEmail, setDetailEmail] = useState('');
  const [detailRole, setDetailRole] = useState<TeamRole>('Technician');
  const [assignJobOpen, setAssignJobOpen] = useState(false);
  const [availableJobs, setAvailableJobs] = useState<JobRecord[]>([]);
  const [selectedJobReference, setSelectedJobReference] = useState('');

  const filters = useForm<TeamFilterInputs>({ defaultValues: { role: '', status: '' } });
  const filterValues = useWatch({ control: filters.control });
  const addMemberForm = useForm<AddMemberInputs>({
    defaultValues: { name: '', email: '', role: 'Technician' },
  });

  const loadMembers = useCallback(async () => {
    setLoading(true);
    setRequestError('');
    try {
      const response = await teamApi.list('all');
      console.log('Team members loaded:', response.data);
      const filterAdminMembers = response.data.filter((member: TeamMemberItem) => member.role !== 'Admin');
      setMembers(filterAdminMembers);
    } catch (error) {
      setRequestError(getApiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadMembers(); }, [loadMembers]);

  const selectedMember = useMemo(
    () => members.find((member) => member.id === selectedMemberId) ?? null,
    [members, selectedMemberId],
  );

  const baseFiltered = useMemo(() => members.filter((member) => {
    const matchesRole = !filterValues.role || member.role === filterValues.role;
    const matchesStatus = !filterValues.status || member.status === filterValues.status;
    const matchesQuery = !query || `${member.name} ${member.email} ${member.role} ${member.skills}`.toLowerCase().includes(query.toLowerCase());
    return matchesRole && matchesStatus && matchesQuery;
  }), [members, filterValues.role, filterValues.status, query]);

  useEffect(() => { setPage(0); }, [query, filterValues.role, filterValues.status]);

  const handleOpenDetail = (member: TeamMemberItem) => {
    setSelectedMemberId(member.id);
    const nameParts = member.name.trim().split(/\s+/).filter(Boolean);
    setDetailFirstName(member.firstName || nameParts[0] || '');
    setDetailLastName(member.lastName || nameParts.slice(1).join(' '));
    setDetailPhone(member.phone || '');
    setDetailEmail(member.email);
    setDetailRole(member.role);
  };

  const handleAddMemberSubmit = async (form: AddMemberInputs) => {
    setSaving(true);
    try {
      const result = await teamApi.invite(form);
      setInviteLink(result.inviteUrl);
      showNotification({
        status: 'success',
        title: 'Invitation link created',
        message: `Share the secure invitation link with ${result.email}. The link expires in 7 days.`,
      });
      addMemberForm.reset({ name: '', email: '', role: 'Technician' });
    } catch (error) {
      showNotification({ status: 'error', title: 'Invitation failed', message: getApiErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  const closeInviteModal = () => {
    if (saving) return;
    setAddMemberOpen(false);
    setInviteLink('');
    addMemberForm.reset({ name: '', email: '', role: 'Technician' });
  };

  const handleCopyInviteLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink);
      showNotification({ status: 'success', title: 'Invite link copied', message: 'Share this link with the team member.' });
    } catch {
      showNotification({ status: 'warning', title: 'Copy unavailable', message: 'Select and copy the invitation link from the field.' });
    }
  };

  const handleSaveDetail = async () => {
    if (!selectedMember || selectedMember.role === 'Admin') return;
    setSaving(true);
    try {
      const updateValues: { firstName: string; lastName: string; phone: string; role: TeamRole; email?: string } = {
        firstName: detailFirstName,
        lastName: detailLastName,
        phone: detailPhone,
        role: detailRole,
      };
      if (detailEmail.trim()) updateValues.email = detailEmail.trim();
      const updated = await teamApi.update(selectedMember.id, updateValues);
      setMembers((previous) => previous.map((member) => member.id === updated.id ? updated : member));
      setDetailFirstName(updated.firstName);
      setDetailLastName(updated.lastName);
      setDetailPhone(updated.phone);
      setDetailEmail(updated.email);
      setDetailRole(updated.role);
      showNotification({ status: 'success', title: 'Member updated', message: `${updated.name}'s profile has been saved.` });
    } catch (error) {
      showNotification({ status: 'error', title: 'Update failed', message: getApiErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  const openAssignJob = async () => {
    if (!selectedMember || selectedMember.role === 'Admin' || selectedMember.activeStatus !== 'Active') return;
    setSaving(true);
    try {
      const records = await jobsApi.listAll(false);
      const eligible = records.filter((job) => job.status !== 'Completed' && job.status !== 'Cancelled By Worker');
      setAvailableJobs(eligible);
      setSelectedJobReference(eligible[0]?.reference ?? '');
      setAssignJobOpen(true);
    } catch (error) {
      showNotification({ status: 'error', title: 'Unable to load jobs', message: getApiErrorMessage(error) });
    } finally { setSaving(false); }
  };

  const handleAssignJob = async () => {
    if (!selectedMember || !selectedJobReference || saving) return;
    const selectedJob = availableJobs.find((job) => job.reference === selectedJobReference);
    if (!selectedJob) return;
    if (selectedMember.role === 'Technician') {
      const previous = selectedJob.assigned[0];
      if (previous && previous.id !== selectedMember.id) {
        const confirmed = window.confirm(`Transfer ${selectedJob.reference} from ${previous.name} to ${selectedMember.name}? ${previous.name} will be removed and ${selectedMember.name} will become the assigned Technician.`);
        if (!confirmed) return;
      }
    } else if (selectedJob.manager && selectedJob.manager.id !== selectedMember.id) {
      const confirmed = window.confirm(`Transfer the Manager slot for ${selectedJob.reference} from ${selectedJob.manager.name} to ${selectedMember.name}?`);
      if (!confirmed) return;
    }
    setSaving(true);
    try {
      if (selectedMember.role === 'Technician') await jobsApi.assign(selectedJob.reference, [selectedMember.id], false);
      else await jobsApi.assignManager(selectedJob.reference, selectedMember.id);
      setAssignJobOpen(false);
      showNotification({ status: 'success', title: 'Job assigned', message: `${selectedJob.reference} is now assigned to ${selectedMember.name}.` });
      await loadMembers();
    } catch (error) {
      showNotification({ status: 'error', title: 'Job assignment failed', message: getApiErrorMessage(error) });
    } finally { setSaving(false); }
  };

  const handleToggleActive = async (member: TeamMemberItem) => {
    setSaving(true);
    try {
      if (member.activeStatus === 'Active') await teamApi.deactivate(member.id);
      else await teamApi.activate(member.id);
      showNotification({
        status: 'info',
        title: member.activeStatus === 'Active' ? 'Member deactivated' : 'Member reactivated',
        message: `${member.name} is now ${member.activeStatus === 'Active' ? 'inactive' : 'active'}.`,
      });
      setSelectedMemberId(null);
      await loadMembers();
    } catch (error) {
      showNotification({ status: 'error', title: 'Status update failed', message: getApiErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  if (selectedMember) {
    const firstName = selectedMember.name.split(' ')[0] || selectedMember.name;
    return (
      <div className="mx-auto min-w-0 max-w-[1400px] space-y-6 p-4 sm:p-6 lg:p-8">
        <div>
          <button type="button" onClick={() => setSelectedMemberId(null)} className="group mb-2 inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-[#0ea5e9] transition-colors hover:text-[#0284c7]">
            <HiChevronLeft className="size-4 stroke-[2.5] transition-transform group-hover:-translate-x-0.5" />
            <span>Back to Team</span>
          </button>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{selectedMember.name}</h1>
              <p className="mt-1 text-sm font-medium text-slate-500">{selectedMember.subtitle}</p>
            </div>
            {selectedMember.role !== 'Admin' && <div className="flex items-center gap-3">
              <ActionButton label={selectedMember.activeStatus === 'Active' ? 'Deactivate' : 'Activate'} variant="danger" className="rounded-full shadow-sm" onClick={() => void handleToggleActive(selectedMember)} isLoading={saving} />
              <ActionButton label="Save" variant="primary" className="rounded-full px-6 shadow-sm" onClick={() => void handleSaveDetail()} isLoading={saving} />
            </div>}
          </div>
        </div>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <Card padding="p-6 sm:p-7" className="rounded-3xl border border-slate-200/80 bg-white shadow-sm">
              <h2 className="mb-4 text-base font-bold text-slate-900">Profile</h2>
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-500">First name</label>
                    <input type="text" value={detailFirstName} onChange={(event) => setDetailFirstName(event.target.value)} className="w-full rounded-2xl border border-transparent bg-[#f4f7fb] p-3.5 text-sm font-medium text-slate-800 transition-all focus:border-[#38bdf8] focus:bg-white focus:outline-none" />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-500">Last name</label>
                    <input type="text" value={detailLastName} onChange={(event) => setDetailLastName(event.target.value)} className="w-full rounded-2xl border border-transparent bg-[#f4f7fb] p-3.5 text-sm font-medium text-slate-800 transition-all focus:border-[#38bdf8] focus:bg-white focus:outline-none" />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-500">Email</label>
                    <input type="email" value={detailEmail} onChange={(event) => setDetailEmail(event.target.value)} className="w-full rounded-2xl border border-transparent bg-[#f4f7fb] p-3.5 text-sm font-medium text-slate-800 transition-all focus:border-[#38bdf8] focus:bg-white focus:outline-none" />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-500">Phone</label>
                    <input type="tel" value={detailPhone} onChange={(event) => setDetailPhone(event.target.value)} placeholder="e.g. +1 330 555 0123" className="w-full rounded-2xl border border-transparent bg-[#f4f7fb] p-3.5 text-sm font-medium text-slate-800 transition-all focus:border-[#38bdf8] focus:bg-white focus:outline-none" />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-500">Role</label>
                    {selectedMember.role === 'Admin' ? <p className="rounded-2xl bg-slate-100 p-3.5 text-sm font-semibold text-slate-600">Admin (managed outside Team Management)</p> : <select value={detailRole} onChange={(event) => setDetailRole(event.target.value as TeamRole)} className="w-full cursor-pointer rounded-2xl border border-transparent bg-[#f4f7fb] p-3.5 text-sm font-medium text-slate-800 transition-all focus:border-[#38bdf8] focus:bg-white focus:outline-none">{roleOptions.map((role) => <option key={role.value} value={role.value}>{role.label}</option>)}</select>}
                  </div>
                </div>
              </div>
            </Card>

            <Card padding="p-6 sm:p-7" className="rounded-3xl border border-slate-200/80 bg-white shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">Assigned jobs</h2>
                {selectedMember.role !== 'Admin' && selectedMember.activeStatus === 'Active' && <button type="button" onClick={() => void openAssignJob()} disabled={saving} className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-sky-50 px-3.5 py-1.5 text-xs font-semibold text-[#0ea5e9] transition-colors hover:bg-sky-100 disabled:opacity-50"><HiPlus className="size-3.5 stroke-[2.5]" /><span>Assign job</span></button>}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead><tr className="border-b border-slate-100">
                    {['JOB', 'DUE', 'STATUS', 'PRIORITY'].map((heading) => <th key={heading} className="whitespace-nowrap px-4 py-3 text-[11px] font-bold tracking-wider text-slate-400">{heading}</th>)}
                  </tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedMember.assignedJobs.length ? selectedMember.assignedJobs.map((item, index) => (
                      <tr key={`${item.job}-${index}`} className="transition-colors hover:bg-slate-50/70">
                        <td className="whitespace-nowrap px-4 py-3.5 text-sm font-bold text-slate-900">{item.job}</td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-sm font-medium text-slate-700">{item.due}</td>
                        <td className="whitespace-nowrap px-4 py-3.5"><Badge variant="status">{item.status}</Badge></td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-sm font-medium text-slate-700">{item.priority}</td>
                      </tr>
                    )) : <tr><td colSpan={4} className="py-6 text-center text-sm text-slate-400">No jobs assigned currently.</td></tr>}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>

          <div className="space-y-6 lg:col-span-5">
            <ModalButton open={assignJobOpen} setOpen={setAssignJobOpen} title={`Assign job to ${selectedMember.name}`}>
              <div className="space-y-4">
                <p className="text-xs text-slate-500">Choose an active job that is available for this role. Technician transfers replace the previous Technician.</p>
                <label className="block text-xs font-semibold text-slate-600">Active job
                  <select value={selectedJobReference} onChange={(event) => setSelectedJobReference(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm" disabled={saving}>
                    {availableJobs.map((job) => <option key={job.reference} value={job.reference}>{job.reference} · {job.type} · {job.assigned[0]?.name || (job.manager?.name ? `Manager: ${job.manager.name}` : 'Unclaimed')}</option>)}
                  </select>
                </label>
                {availableJobs.length === 0 && <p className="text-xs text-slate-500">No eligible active jobs are available for this member.</p>}
                <ButtonContainer><ActionButton label="Cancel" variant="secondary" onClick={() => setAssignJobOpen(false)} disabled={saving} /><ActionButton label="Assign job" onClick={() => void handleAssignJob()} isLoading={saving} disabled={!selectedJobReference || availableJobs.length === 0} /></ButtonContainer>
              </div>
            </ModalButton>

            <Card padding="p-6 sm:p-7" className="rounded-3xl border border-slate-200/80 bg-white shadow-sm">
              <h2 className="mb-4 text-base font-bold text-slate-900">Workload</h2>
              <div className="rounded-2xl border border-sky-100 bg-[#dff1fd] p-6">
                <div className="text-2xl font-extrabold leading-tight text-slate-900 sm:text-3xl">{selectedMember.workload.text}</div>
                <div className="mt-1 text-xs font-medium text-slate-600 sm:text-sm">{selectedMember.workload.capacityText}</div>
                <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-white/70"><div className="h-full rounded-full bg-[#0ea5e9] transition-all duration-300" style={{ width: `${selectedMember.workload.percentage}%` }} /></div>
                <div className="mt-3 text-xs font-semibold text-slate-600">{selectedMember.workload.note}</div>
              </div>
              <button type="button" onClick={() => showNotification({ status: 'info', title: `Message ${firstName}`, message: 'Messaging is not connected in the current application yet.' })} className="mt-4 flex w-full cursor-pointer items-center justify-center rounded-2xl border border-slate-200/90 bg-white px-4 py-3 text-sm font-semibold text-slate-800 shadow-2xs transition-colors hover:bg-slate-50">Message {firstName}</button>
            </Card>

            <Card padding="p-6 sm:p-7" className="rounded-3xl border border-slate-200/80 bg-white shadow-sm">
              <h2 className="mb-4 text-base font-bold text-slate-900">Recent jobs</h2>
              <div className="divide-y divide-slate-100">
                {selectedMember.recentJobs.length ? selectedMember.recentJobs.map((job, index) => (
                  <div key={`${job.reference}-${index}`} className="flex items-center justify-between gap-2 py-3">
                    <span className="text-sm font-bold text-slate-900">{job.reference}</span>
                    <div className="flex items-center gap-2"><Badge variant="type">{job.type}</Badge><Badge variant="status">{job.status}</Badge></div>
                  </div>
                )) : <p className="py-4 text-center text-sm text-slate-400">No recent jobs recorded.</p>}
              </div>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  const ActionButtons = ({ id }: { id: TeamMemberItem }) => (
    <ActionButton label="Open" variant="link" className="text-sm font-semibold" onClick={() => handleOpenDetail(id)} />
  );

  const renderTabContent = (rows: TeamMemberItem[]) => {
    const tableData = rows.map((member) => ({
      ...member,
      memberDisplay: <div><div className="font-bold leading-snug text-slate-900">{member.name}</div><div className="mt-0.5 text-xs font-normal text-slate-400">{member.email || 'No email added'}</div></div>,
      statusDisplay: <MemberStatusBadge value={member.status} />,
    }));
    return (
      <div className="space-y-6">
        <Card padding="p-0" className="border-0 bg-transparent shadow-none">
          <FilterBar placeholder="Search team by name or email" value={query} handleChange={(value) => { setQuery(value); setPage(0); }}>
            <SelectFields label="Role" fieldName="role" control={filters.control} variant="filter" placeholder="Role" options={roleOptions} />
            <SelectFields label="Status" fieldName="status" control={filters.control} variant="filter" placeholder="Status" options={statusOptions} />
          </FilterBar>
        </Card>
        <div className="mt-5 w-full min-w-0 overflow-hidden">
          {requestError && <div className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{requestError}<button type="button" onClick={() => void loadMembers()} className="ml-3 font-semibold underline">Retry</button></div>}
          <DynamicTable
            tableHeader={['MEMBER', 'ROLE', 'JOBS', 'CAPACITY', 'SKILLS', 'STATUS']}
            verifyParam={['memberDisplay', 'role', 'jobs', 'capacity', 'skills', 'statusDisplay']}
            data={tableData.slice(page * ROWS_PER_PAGE, page * ROWS_PER_PAGE + ROWS_PER_PAGE)}
            Action={ActionButtons}
            actionText=""
            count={rows.length}
            page={page}
            rowsPerPage={ROWS_PER_PAGE}
            onPageChange={setPage}
            fetchList={() => { void loadMembers(); }}
            isLoading={loading}
            itemLabel="members"
          />
          {!loading && rows.length === 0 && <p className="px-4 py-8 text-center text-sm text-slate-500">No team members found.</p>}
        </div>
      </div>
    );
  };

  const activeRows = baseFiltered.filter((member) => member.activeStatus === 'Active');
  const inactiveRows = baseFiltered.filter((member) => member.activeStatus === 'Inactive');
  const tabsConfig = [
    { title: 'Active', count: members.filter((member) => member.activeStatus === 'Active').length, component: renderTabContent(activeRows) },
    { title: 'Inactive', count: members.filter((member) => member.activeStatus === 'Inactive').length, component: renderTabContent(inactiveRows) },
  ];

  return (
    <div className="mx-auto min-w-0 max-w-[1400px] space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Team</h1>
          <p className="mt-1 text-sm font-medium text-slate-500">Technicians and admins with access to IRS Admin.</p>
        </div>
        <div className="flex items-center gap-3">
          <ModalButton
            open={addMemberOpen}
            setOpen={(open) => { if (open) { setInviteLink(''); setAddMemberOpen(true); } else closeInviteModal(); }}
            title="Add team member"
            trigger={<ActionButton icon={<HiPlus className="size-4 stroke-[2.5]" />} label="Add member" className="shadow-md" />}
          >
            {inviteLink ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-800">
                  <p className="font-bold">Invitation link created</p>
                  <p className="mt-1">Email delivery is not configured in this project yet. Copy this secure link and share it with the team member.</p>
                </div>
                <label className="block text-xs font-semibold text-slate-600">Invitation link</label>
                <input readOnly value={inviteLink} onFocus={(event) => event.currentTarget.select()} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-700" />
                <ButtonContainer>
                  <ActionButton label="Done" variant="secondary" onClick={closeInviteModal} />
                  <ActionButton label="Copy invite link" onClick={() => void handleCopyInviteLink()} />
                </ButtonContainer>
              </div>
            ) : (
              <form onSubmit={addMemberForm.handleSubmit(handleAddMemberSubmit)} className="space-y-4">
                <p className="-mt-3 mb-2 text-sm font-medium text-slate-500">Create a secure invitation link for access to IRS Admin.</p>
                <InputFields label="Full name" fieldName="name" control={addMemberForm.control} rules={{ required: 'Full name is required' }} error={addMemberForm.formState.errors.name} placeholder="e.g. Alex Morgan" />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <InputFields label="Email" fieldName="email" type="email" control={addMemberForm.control} rules={{ required: 'Email is required', pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Enter a valid email address' } }} error={addMemberForm.formState.errors.email} placeholder="name@irsroofing.com" />
                  <SelectFields label="Role" fieldName="role" control={addMemberForm.control} options={roleOptions} placeholder="Technician" />
                </div>
                <ButtonContainer>
                  <ActionButton label="Cancel" variant="secondary" onClick={closeInviteModal} />
                  <ActionButton label="Send invite" type="submit" isLoading={saving} />
                </ButtonContainer>
              </form>
            )}
          </ModalButton>
        </div>
      </div>
      {requestError && <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{requestError}<button type="button" onClick={() => void loadMembers()} className="ml-3 font-semibold underline">Retry</button></div>}
      <DynamicTabs steps={tabsConfig} onChange={() => setPage(0)} />
    </div>
  );
}
