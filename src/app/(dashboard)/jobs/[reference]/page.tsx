'use client';

import React, { use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { HiArrowLeft, HiOutlinePhoto, HiOutlinePlus, HiOutlineDocumentText } from 'react-icons/hi2';
import Card from '@/components/card/Card';
import ActionButton from '@/components/actionButton';
import Badge from '@/components/Badge';
import { Avatar } from '@/components/Avatar';
import ModalButton from '@/components/modalButton/modalButton';
import TextAreaField from '@/components/TextAreaField';
import ButtonContainer from '@/components/buttonContainer';
import { useJobs, jobStatuses } from '@/context/JobsContext';
import { useForm } from 'react-hook-form';
import { jobsApi, JobPhotoRecord, JobRecord, JobStatus, getApiErrorMessage } from '@/services/jobs.service';
import { teamApi } from '@/services/team.service';
import { roofSectionsApi, type RoofSectionRecord } from '@/services/roof-sections.service';
import type { TeamMemberItem } from '@/types/Team';
import { AUTH_SESSION_KEY, parseSessionUser, type UserRole } from '@/utils/authSession';

const allowedImageTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const maxPhotoSize = 15 * 1024 * 1024;
const maxAttachmentSize = 25 * 1024 * 1024;

type PhotoTileProps = {
  photo: JobPhotoRecord;
  previewUrl?: string;
  disabled: boolean;
  onReplace: (photoId: string, file: File) => void;
  onDelete: (photoId: string) => void;
};

function PhotoTile({ photo, previewUrl, disabled, onReplace, onDelete }: PhotoTileProps) {
  return (
    <div className="group relative w-36 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
      <div className="aspect-square bg-sky-50">
        {previewUrl ? (
          <img src={previewUrl} alt={photo.filename} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-sky-500"><HiOutlinePhoto className="size-8" /></div>
        )}
      </div>
      <div className="space-y-2 p-2">
        <p className="truncate text-[11px] font-medium text-slate-500" title={photo.filename}>{photo.filename}</p>
        <div className="flex items-center gap-2">
          <label className={`cursor-pointer text-xs font-semibold text-sky-600 hover:underline ${disabled ? 'pointer-events-none opacity-50' : ''}`}>
            Replace
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" disabled={disabled}
              onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) onReplace(photo.id, file); }} />
          </label>
          <button type="button" disabled={disabled} onClick={() => onDelete(photo.id)} className="text-xs font-semibold text-rose-600 hover:underline disabled:opacity-50">Remove</button>
        </div>
      </div>
    </div>
  );
}

function JobDetailContent({ params }: { params: Promise<{ reference: string }> }) {
  const router = useRouter();
  const { reference } = use(params);
  const { showNotification } = useJobs();
  const [job, setJob] = useState<JobRecord | null>(null);
  const [teamMembers, setTeamMembers] = useState<TeamMemberItem[]>([]);
  const [selectedAssigneeIds, setSelectedAssigneeIds] = useState<string[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<JobStatus>('In Progress');
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [attachmentError, setAttachmentError] = useState('');
  const [noteOpen, setNoteOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [teamLoading, setTeamLoading] = useState(false);
  const [role, setRole] = useState<UserRole | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState('');
  const [customEditOpen, setCustomEditOpen] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customDescription, setCustomDescription] = useState('');
  const [leakEditOpen, setLeakEditOpen] = useState(false);
  const [leakReporterFirst, setLeakReporterFirst] = useState('');
  const [leakReporterLast, setLeakReporterLast] = useState('');
  const [leakReporterPhone, setLeakReporterPhone] = useState('');
  const [leakReporterEmail, setLeakReporterEmail] = useState('');
  const [leakSeverity, setLeakSeverity] = useState('');
  const [leakDescription, setLeakDescription] = useState('');
  const [leakRoofSectionId, setLeakRoofSectionId] = useState('');
  const [leakRoofSections, setLeakRoofSections] = useState<RoofSectionRecord[]>([]);
  const reportUploadInputRef = useRef<HTMLInputElement>(null);
  const workUploadInputRef = useRef<HTMLInputElement>(null);
  const attachmentInputRef = useRef<HTMLInputElement>(null);
  const noteForm = useForm<{ note: string }>({ defaultValues: { note: '' } });

  const isAdmin = role === 'Admin';
  const canAssign = role === 'Admin';
  const canClaim = role === 'Manager' || role === 'Worker';
  const isArchived = Boolean(job?.archivedAt);
  const maxReportPhotos = job?.type === 'Leak' ? 10 : 200;
  const maxWorkPhotos = 200;
  const reportPhotos = useMemo(() => job?.photos.filter((photo) => photo.category === 'REPORT') ?? [], [job?.photos]);
  const workPhotos = useMemo(() => job?.photos.filter((photo) => photo.category === 'WORK') ?? [], [job?.photos]);
  const canAddReportPhoto = Boolean(job && !isArchived && (job.type !== 'Leak' || isAdmin || (job.createdById && currentUserId === job.createdById && role !== 'client' && role !== 'custodian' && Date.now() - new Date(job.createdAt).getTime() < 5 * 60 * 1000 && reportPhotos.length === 0)));

  useEffect(() => {
    try {
      const user = parseSessionUser(window.sessionStorage.getItem(AUTH_SESSION_KEY));
      setRole(user?.role ?? null);
      setCurrentUserId(user?.id ?? null);
    } catch {
      setRole(null);
    }
  }, []);

  const handleJobActionError = (error: unknown, title: string) => {
    const message = getApiErrorMessage(error);
    if (message.toLowerCase().includes('no longer have access')) {
      showNotification({ status: 'warning', title: 'Job access removed', message: 'You no longer have access to this job. Returning to Jobs.' });
      router.replace('/jobs');
    } else {
      showNotification({ status: 'error', title, message });
    }
    return message;
  };

  const loadJob = useCallback(async () => {
    setLoading(true);
    try {
      const record = await jobsApi.get(reference);
      setJob(record);
      setSelectedStatus(record.status);
    } catch (error) {
      const message = getApiErrorMessage(error);
      if (message.toLowerCase().includes('no longer have access')) {
        showNotification({ status: 'warning', title: 'Job access removed', message: 'You no longer have access to this job. Returning to Jobs.' });
        router.replace('/jobs');
      } else {
        showNotification({ status: 'error', title: 'Unable to load job', message });
      }
      setJob(null);
    } finally {
      setLoading(false);
    }
  }, [reference, showNotification, router]);

  useEffect(() => {
    void loadJob();
  }, [loadJob]);

  // The team list is only needed by the assign dialog, so fetch it on open.
  useEffect(() => {
    if (!assignOpen) return;
    setTeamLoading(true);
    teamApi.list('active').then((response) => {
      setTeamMembers(response.data.filter((member) => member.role === 'Technician' && member.activeStatus === 'Active'));
    }).catch(() => setTeamMembers([]))
      .finally(() => setTeamLoading(false));
  }, [assignOpen]);

  useEffect(() => {
    if (job?.type !== 'Custom Assignment') return;
    setCustomTitle(job.customDetails?.title || job.projectName || '');
    setCustomDescription(job.customDetails?.description || job.description || '');
  }, [job?.id, job?.customDetails?.title, job?.customDetails?.description, job?.projectName, job?.description, job?.type]);

  useEffect(() => {
    if (job?.type !== 'Leak' || !job.leakDetails) return;
    setLeakReporterFirst(job.leakDetails.reporterFirstName || '');
    setLeakReporterLast(job.leakDetails.reporterLastName || '');
    setLeakReporterPhone(job.leakDetails.reporterPhone || '');
    setLeakReporterEmail(job.leakDetails.reporterEmail || '');
    setLeakSeverity(job.leakDetails.severity || '');
    setLeakDescription(job.description || '');
    setLeakRoofSectionId(job.leakDetails.roofSection?.id || '');
    if (isAdmin && job.buildingId) {
      roofSectionsApi.list({ buildingId: job.buildingId, status: 'active', page: 1, limit: 100 })
        .then((response) => setLeakRoofSections(response.data))
        .catch(() => setLeakRoofSections([]));
    }
  }, [job?.id, job?.type, job?.description, job?.leakDetails?.reporterFirstName, job?.leakDetails?.reporterLastName, job?.leakDetails?.reporterPhone, job?.leakDetails?.reporterEmail, job?.leakDetails?.severity, job?.leakDetails?.roofSection?.id, job?.buildingId, isAdmin]);

  useEffect(() => {
    if (!job) return;
    let cancelled = false;
    const createdUrls: string[] = [];
    setPhotoUrls({});
    Promise.all(job.photos.map(async (photo) => {
      try {
        const blob = await jobsApi.photoBlob(reference, photo.id);
        const url = URL.createObjectURL(blob);
        if (cancelled) { URL.revokeObjectURL(url); return [photo.id, ''] as const; }
        createdUrls.push(url);
        return [photo.id, url] as const;
      } catch {
        return [photo.id, ''] as const;
      }
    })).then((entries) => {
      if (!cancelled) setPhotoUrls(Object.fromEntries(entries.filter(([, url]) => Boolean(url))));
    });
    return () => { cancelled = true; createdUrls.forEach((url) => URL.revokeObjectURL(url)); };
  }, [job?.photos, reference]);

  const handleClaimJob = async () => {
    if (!job || !canClaim || saving || isArchived) return;
    setSaving(true);
    try {
      const updated = await jobsApi.claim(job.reference);
      setJob(updated);
      showNotification({ status: 'success', title: 'Job claimed', message: role === 'Manager' ? 'You claimed the Manager slot. A Technician can still claim the Technician slot separately.' : 'You are now the assigned Technician. Other Technicians can no longer claim this job.' });
    } catch (error) { handleJobActionError(error, 'Job claim failed'); }
    finally { setSaving(false); }
  };

  const handleCancelByWorker = async () => {
    if (!job || role !== 'Worker' || !job.assigned.some((member) => member.id === currentUserId) || saving || isArchived) return;
    if (!window.confirm(`Mark ${job.reference} as Cancelled By Worker? The Client Portal will continue to show it as Reported.`)) return;
    setSaving(true);
    try {
      const updated = await jobsApi.updateStatus(job.reference, 'Cancelled By Worker');
      setJob(updated); setSelectedStatus(updated.status);
      showNotification({ status: 'success', title: 'Job cancelled', message: `${job.reference} was marked Cancelled By Worker.` });
    } catch (error) { handleJobActionError(error, 'Cancellation failed'); }
    finally { setSaving(false); }
  };

  const handleStatusSave = async () => {
    if (!job || isArchived || saving) return;
    setSaving(true);
    try {
      const updated = await jobsApi.updateStatus(job.reference, selectedStatus);
      setJob(updated);
      showNotification({ status: 'success', title: 'Status updated', message: `${job.reference} status changed to ${selectedStatus}.` });
    } catch (error) {
      handleJobActionError(error, 'Status update failed');
    } finally { setSaving(false); }
  };

  const handleAddNote = async (data: { note: string }) => {
    if (!job || !data.note.trim() || isArchived || saving) return;
    setSaving(true);
    try {
      const updated = await jobsApi.addDiaryNote(job.reference, data.note.trim());
      setJob(updated);
      setNoteOpen(false);
      noteForm.reset();
      showNotification({ status: 'success', title: 'Note added', message: 'Note was saved with its author and timestamp.' });
    } catch (error) {
      handleJobActionError(error, 'Note could not be saved');
    } finally { setSaving(false); }
  };

  const handleSaveLeakOriginal = async () => {
    if (!job || job.type !== 'Leak' || !isAdmin || isArchived || saving) return;
    const first = leakReporterFirst.trim();
    const last = leakReporterLast.trim();
    const phone = leakReporterPhone.trim();
    const email = leakReporterEmail.trim().toLowerCase();
    const description = leakDescription.trim();
    const digits = phone.replace(/\D/g, '').length;
    if (!first || !last || digits < 10 || digits > 15 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || description.length < 10 || description.length > 2000 || !leakRoofSectionId) {
      showNotification({ status: 'error', title: 'Invalid original report', message: 'Check reporter name, valid phone/email, description (10–2,000 characters) and Roof Section.' });
      return;
    }
    setSaving(true);
    try {
      const updated = await jobsApi.updateFields(job.reference, {
        description,
        reporterFirstName: first,
        reporterLastName: last,
        reporterPhone: phone,
        reporterEmail: email,
        severity: leakSeverity || undefined,
        roofSectionId: leakRoofSectionId,
      });
      setJob(updated);
      setLeakEditOpen(false);
      showNotification({ status: 'success', title: 'Original report corrected', message: 'The updated fields and their previous values were recorded in the job diary.' });
    } catch (error) {
      handleJobActionError(error, 'Original report correction failed');
    } finally { setSaving(false); }
  };

  const handleSaveCustomDetails = async () => {
    if (!job || job.type !== 'Custom Assignment' || !canAssign || isArchived || saving) return;
    const title = customTitle.trim();
    if (!title || title.length > 120) {
      showNotification({ status: 'error', title: 'Invalid assignment title', message: 'Enter an assignment title up to 120 characters.' });
      return;
    }
    setSaving(true);
    try {
      const updated = await jobsApi.updateFields(job.reference, { title, description: customDescription.trim() });
      setJob(updated);
      setCustomEditOpen(false);
      showNotification({ status: 'success', title: 'Assignment updated', message: `${updated.reference} details were saved and recorded in the diary.` });
    } catch (error) {
      handleJobActionError(error, 'Assignment update failed');
    } finally { setSaving(false); }
  };

  const handleEditNote = async (noteId: string) => {
    if (!job || !editingNoteText.trim() || saving || !isAdmin) return;
    setSaving(true);
    try {
      const updated = await jobsApi.editNote(job.reference, noteId, editingNoteText.trim());
      setJob(updated);
      setEditingNoteId(null);
      setEditingNoteText('');
      showNotification({ status: 'success', title: 'Note updated', message: 'The original text was retained in the job diary.' });
    } catch (error) {
      handleJobActionError(error, 'Note update failed');
    } finally { setSaving(false); }
  };

  const validateFiles = (files: File[], category: 'REPORT' | 'WORK') => {
    if (!job) return false;
    const existingCount = job.photos.filter((photo) => photo.category === category).length;
    const categoryLimit = category === 'REPORT' ? maxReportPhotos : maxWorkPhotos;
    if (existingCount + files.length > categoryLimit) {
      setPhotoError(`A ${job.type} can have at most ${categoryLimit} ${category === 'REPORT' ? 'report' : 'work'} photos.`);
      return false;
    }
    const invalid = files.find((file) => !allowedImageTypes.includes(file.type) || file.size > maxPhotoSize);
    if (invalid) { setPhotoError('Use JPG, PNG, WEBP or GIF images up to 15 MB each.'); return false; }
    setPhotoError('');
    return true;
  };

  const handleUploadPhotos = async (event: React.ChangeEvent<HTMLInputElement>, category: 'REPORT' | 'WORK') => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!job || files.length === 0 || !validateFiles(files, category) || isArchived || saving) return;
    if (category === 'REPORT' && !canAddReportPhoto) {
      setPhotoError('Original report photos are locked. Add new images to Work Photos instead.');
      return;
    }
    setSaving(true);
    try {
      const updated = await jobsApi.uploadPhotos(job.reference, files, category);
      setJob(updated);
      showNotification({ status: 'success', title: 'Photos uploaded', message: `${files.length} photo${files.length === 1 ? '' : 's'} added to ${job.reference}.` });
    } catch (error) {
      setPhotoError(getApiErrorMessage(error));
      handleJobActionError(error, 'Photo upload failed');
    } finally { setSaving(false); }
  };

  const handleReplacePhoto = async (photoId: string, file: File) => {
    if (!job || isArchived || saving || (job.type === 'Leak' && reportPhotos.some((photo) => photo.id === photoId) && !isAdmin)) return;
    if (!allowedImageTypes.includes(file.type) || file.size > maxPhotoSize) { setPhotoError('Use JPG, PNG, WEBP or GIF images up to 15 MB.'); return; }
    setPhotoError(''); setSaving(true);
    try {
      const updated = await jobsApi.replacePhoto(job.reference, photoId, file);
      setJob(updated);
      showNotification({ status: 'success', title: 'Photo updated', message: 'The selected job photo has been replaced.' });
    } catch (error) { handleJobActionError(error, 'Photo update failed'); }
    finally { setSaving(false); }
  };

  const handleDeletePhoto = async (photoId: string) => {
    if (!job || isArchived || saving || !window.confirm('Remove this photo from the job?')) return;
    setSaving(true);
    try {
      await jobsApi.deletePhoto(job.reference, photoId);
      await loadJob();
      showNotification({ status: 'success', title: 'Photo removed', message: 'The photo has been removed from this job.' });
    } catch (error) { handleJobActionError(error, 'Photo removal failed'); }
    finally { setSaving(false); }
  };

  const handleUploadAttachments = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!job || files.length === 0 || isArchived || saving) return;
    const invalid = files.find((file) => {
      const isAllowed = file.type === 'application/pdf' || allowedImageTypes.includes(file.type);
      return !isAllowed || file.size > maxAttachmentSize;
    });
    if (invalid) { setAttachmentError('Upload PDF, JPG, PNG, WEBP or GIF files up to 25 MB each.'); return; }
    setAttachmentError(''); setSaving(true);
    try {
      const updated = await jobsApi.uploadAttachments(job.reference, files);
      setJob(updated);
      showNotification({ status: 'success', title: 'Documents uploaded', message: `${files.length} file(s) attached to ${job.reference}.` });
    } catch (error) {
      setAttachmentError(getApiErrorMessage(error));
      handleJobActionError(error, 'Document upload failed');
    } finally { setSaving(false); }
  };

  const handleDownloadAttachment = async (attachmentId: string, filename: string) => {
    if (!job) return;
    try {
      const blob = await jobsApi.attachmentBlob(job.reference, attachmentId);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      handleJobActionError(error, 'Download failed');
    }
  };

  const toggleAssignee = (memberId: string, checked: boolean) => {
    setSelectedAssigneeIds(checked ? [memberId] : []);
  };

  const openAssign = () => {
    if (!job || isArchived || !canAssign) return;
    setSelectedAssigneeIds(job.assigned.slice(0, 1).map((member) => member.id));
    setAssignOpen(true);
  };

  const handleReassign = async () => {
    if (!job || isArchived || saving || !canAssign || selectedAssigneeIds.length !== 1) return;
    const nextMember = teamMembers.find((member) => member.id === selectedAssigneeIds[0]);
    const previousMember = job.assigned[0];
    if (previousMember && nextMember && previousMember.id !== nextMember.id) {
      const confirmed = window.confirm(`Transfer ${job.reference} from ${previousMember.name} to ${nextMember.name}? ${previousMember.name} will be removed and ${nextMember.name} will become the assigned Technician.`);
      if (!confirmed) return;
    }
    setSaving(true);
    try {
      const updated = await jobsApi.assign(job.reference, selectedAssigneeIds, false);
      setJob(updated);
      setAssignOpen(false);
      showNotification({ status: 'success', title: 'Assignment updated', message: `${job.reference} was assigned to ${updated.assigned.map((member) => member.name).join(', ')}. Status was not changed.` });
    } catch (error) { handleJobActionError(error, 'Assignment failed'); }
    finally { setSaving(false); }
  };

  const handleMoveToAllTeam = async () => {
    if (!job || isArchived || saving || !canAssign) return;
    setSaving(true);
    try {
      const updated = await jobsApi.moveToAllTeam(job.reference);
      setJob(updated);
      setSelectedAssigneeIds([]);
      setAssignOpen(false);
      showNotification({ status: 'success', title: 'Moved to All Team', message: `${job.reference} is visible to all active Workers. Its status was not changed.` });
    } catch (error) { handleJobActionError(error, 'Assignment update failed'); }
    finally { setSaving(false); }
  };

  const handleArchive = async () => {
    if (!job || !isAdmin || !window.confirm(`Archive ${job.reference}?`)) return;
    try {
      await jobsApi.archive(job.reference);
      showNotification({ status: 'success', title: 'Job archived', message: `${job.reference} has been archived.` });
      router.push('/jobs');
    } catch (error) { showNotification({ status: 'error', title: 'Archive failed', message: getApiErrorMessage(error) }); }
  };

  const handleRestore = async () => {
    if (!job || !isAdmin) return;
    try {
      await jobsApi.restore(job.reference);
      showNotification({ status: 'success', title: 'Job restored', message: `${job.reference} is active again.` });
      await loadJob();
    } catch (error) { showNotification({ status: 'error', title: 'Restore failed', message: getApiErrorMessage(error) }); }
  };

  if (loading) return <div className="p-8 text-slate-500">Loading job...</div>;
  if (!job) return (
    <div className="mx-auto max-w-[1400px] p-8">
      <Link href="/jobs" className="text-sm font-semibold text-sky-600">← Back to Jobs</Link>
      <p className="mt-6 text-slate-500">Job not found or could not be loaded.</p>
    </div>
  );

  const dotColors: Record<string, string> = {
    emerald: 'bg-emerald-500', amber: 'bg-amber-500', brand: 'bg-[#0ea5e9]', rose: 'bg-rose-500', slate: 'bg-slate-400',
  };
  const renderPhotoGallery = (photos: JobPhotoRecord[], emptyText: string) => (
    <div className="space-y-3">
      {photos.length > 0 ? (
        <div className="flex flex-wrap gap-3">
          {photos.map((photo) => {
            const lockedOriginal = job.type === 'Leak' && photo.category === 'REPORT' && !isAdmin;
            return <PhotoTile key={photo.id} photo={photo} previewUrl={photoUrls[photo.id]} disabled={saving || isArchived || lockedOriginal} onReplace={handleReplacePhoto} onDelete={handleDeletePhoto} />;
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs text-slate-400">
          <HiOutlinePhoto className="mx-auto mb-2 size-6" />{emptyText}
        </div>
      )}
    </div>
  );

  const leak = job.leakDetails;
  const roofing = job.roofingPmDetails;
  const hvac = job.hvacPmVisit;

  return (
    <div className="mx-auto min-w-0 max-w-[1400px] space-y-6 p-4 sm:p-6 lg:p-8">
      <Link href="/jobs" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0ea5e9] hover:text-[#0284c7]"><HiArrowLeft className="size-3.5" />Back to Jobs</Link>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">{job.reference}</h1>
          <p className="mt-1 text-sm font-medium text-slate-500">{job.type} · {job.location} · {job.date}</p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <Badge variant="status">{job.status}</Badge>
            {job.isAllTeam
              ? <span className="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700">All Team</span>
              : <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">Assigned</span>}
            {isArchived && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500">Archived</span>}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
            {canClaim && !isArchived && job.status !== 'Completed' && job.status !== 'Cancelled By Worker' && ((role === 'Manager' && !job.managerId) || (role === 'Worker' && job.isAllTeam && job.assigned.length === 0)) && <ActionButton label={role === 'Manager' ? 'Claim as Manager' : 'Claim as Technician'} variant="secondary" onClick={() => void handleClaimJob()} isLoading={saving} />}
            {role === 'Worker' && !isArchived && job.assigned.some((member) => member.id === currentUserId) && job.status !== 'Completed' && job.status !== 'Cancelled By Worker' && <ActionButton label="Cancel job" variant="danger" onClick={() => void handleCancelByWorker()} isLoading={saving} />}
          {canAssign && !isArchived && <ActionButton label="Reassign" variant="secondary" onClick={openAssign} />}
          {isAdmin && (isArchived
            ? <ActionButton label="Restore" variant="secondary" onClick={() => void handleRestore()} />
            : <ActionButton label="Archive" variant="danger" onClick={() => void handleArchive()} />)}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <Card padding="p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Avatar name={job.reporter} initials={job.reporterInitials} color="emerald" />
                <div><h3 className="text-sm font-bold leading-tight text-slate-900">{job.reporter}</h3><p className="text-xs text-slate-500">{job.reporterRole}</p></div>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-sky-100 bg-sky-50 px-3 py-1 text-xs font-semibold text-[#0ea5e9]">Original report · locked</span>
                {isAdmin && job.type === 'Leak' && !isArchived && <ActionButton label="Correct report" variant="secondary" onClick={() => setLeakEditOpen(true)} />}
              </div>
            </div>
            <p className="mb-4 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{job.description}</p>

            {leak && (
              <div className="mb-5 grid grid-cols-1 gap-3 rounded-2xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
                <div><span className="text-xs text-slate-400">Reporter contact</span><p className="font-semibold text-slate-800">{[leak.reporterFirstName, leak.reporterLastName].filter(Boolean).join(' ') || job.reporter}</p></div>
                <div><span className="text-xs text-slate-400">Phone / Email</span><p className="font-semibold text-slate-800">{leak.reporterPhone || '—'} · {leak.reporterEmail || '—'}</p></div>
                <div><span className="text-xs text-slate-400">Roof section</span><p className="font-semibold text-slate-800">{leak.roofSection?.label || '—'}</p></div>
                <div><span className="text-xs text-slate-400">Severity</span><p className="font-semibold text-slate-800">{leak.severity || '—'}</p></div>
              </div>
            )}
            {roofing && (
              <div className="mb-5 grid grid-cols-1 gap-3 rounded-2xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
                <div><span className="text-xs text-slate-400">Roof section</span><p className="font-semibold text-slate-800">{roofing.roofSection?.label || '—'}</p></div>
                <div><span className="text-xs text-slate-400">Inspection date</span><p className="font-semibold text-slate-800">{roofing.inspectionDate ? new Date(roofing.inspectionDate).toLocaleDateString() : '—'}</p></div>
                <div><span className="text-xs text-slate-400">Inspector / Weather</span><p className="font-semibold text-slate-800">{roofing.inspectorName || job.reporter} · {roofing.weather || '—'}</p></div>
                <div><span className="text-xs text-slate-400">Repairs</span><p className="font-semibold text-slate-800">{roofing.repairsCount ?? 0} · {roofing.repairsMade || 'No repair notes'}</p></div>
              </div>
            )}
            {hvac && (
              <div className="mb-5 grid grid-cols-1 gap-3 rounded-2xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
                <div><span className="text-xs text-slate-400">HVAC unit</span><p className="font-semibold text-slate-800">{hvac.hvacUnit?.name || '—'}</p></div>
                <div><span className="text-xs text-slate-400">Visit date</span><p className="font-semibold text-slate-800">{hvac.visitDate ? new Date(hvac.visitDate).toLocaleDateString() : '—'}</p></div>
                <div><span className="text-xs text-slate-400">Technician / Furnace type</span><p className="font-semibold text-slate-800">{hvac.technicianName || job.reporter} · {hvac.furnaceTypeSnapshot || '—'}</p></div>
                <div><span className="text-xs text-slate-400">Maintenance plan</span><p className="font-semibold text-slate-800">{hvac.maintenancePlanSnapshot || '—'}</p></div>
              </div>
            )}
            {job.type === 'Custom Assignment' && (
              <div className="mb-5 rounded-2xl border border-violet-100 bg-violet-50/70 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-violet-500">Custom Assignment</p>
                    <p className="mt-1 font-bold text-slate-900">{job.customDetails?.title || job.projectName}</p>
                    {job.customDetails?.description && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{job.customDetails.description}</p>}
                  </div>
                  {canAssign && !isArchived && <ActionButton label="Edit details" variant="secondary" onClick={() => setCustomEditOpen(true)} />}
                </div>
              </div>
            )}

            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-slate-900">Report photos</h3>
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-400">{reportPhotos.length} report</span>
                {canAddReportPhoto && <button type="button" onClick={() => reportUploadInputRef.current?.click()} disabled={saving || reportPhotos.length >= maxReportPhotos} className="text-xs font-semibold text-sky-600 hover:underline disabled:opacity-50">Add report photo</button>}
                <input ref={reportUploadInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={(event) => void handleUploadPhotos(event, 'REPORT')} />
              </div>
            </div>
            {renderPhotoGallery(reportPhotos, 'No report photos uploaded.')}
          </Card>

          <Card padding="p-6">
            <h2 className="mb-4 text-base font-bold text-slate-900">Work accomplished</h2>
            {job.workNote && <div className="mb-4 whitespace-pre-wrap rounded-2xl border border-slate-100 bg-slate-50/90 p-4 text-sm leading-relaxed text-slate-700">{job.workNote}</div>}
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <ActionButton label="Add note" variant="secondary" icon={<HiOutlinePlus className="size-4" />} onClick={() => setNoteOpen(true)} disabled={isArchived || saving} />
              <ActionButton label="Add photo" variant="secondary" icon={<HiOutlinePhoto className="size-4" />} onClick={() => workUploadInputRef.current?.click()} disabled={isArchived || saving || workPhotos.length >= maxWorkPhotos} />
              <ActionButton label="Add document" variant="secondary" icon={<HiOutlineDocumentText className="size-4" />} onClick={() => attachmentInputRef.current?.click()} disabled={isArchived || saving} />
              <input ref={workUploadInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={(event) => void handleUploadPhotos(event, 'WORK')} />
              <input ref={attachmentInputRef} type="file" accept="application/pdf,image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={(event) => void handleUploadAttachments(event)} />
            </div>

            {job.notes.length > 0 && (
              <div className="mb-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">Work notes</h3>
                {job.notes.map((note) => (
                  <div key={note.id} className="rounded-2xl border border-slate-100 p-3">
                    <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-600">{note.author} · {new Date(note.createdAt).toLocaleString()}</span>
                      <div className="flex items-center gap-2">
                        {note.editedAt && <span className="text-[10px] text-slate-400">Edited</span>}
                        {isAdmin && !isArchived && <button type="button" onClick={() => { setEditingNoteId(note.id); setEditingNoteText(note.text); }} className="text-xs font-semibold text-sky-600 hover:underline">Edit</button>}
                      </div>
                    </div>
                    {editingNoteId === note.id ? (
                      <div className="space-y-2">
                        <textarea value={editingNoteText} onChange={(event) => setEditingNoteText(event.target.value)} rows={3} className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-sky-400" />
                        <div className="flex gap-2"><ActionButton label="Save note" onClick={() => void handleEditNote(note.id)} isLoading={saving} /><ActionButton label="Cancel" variant="secondary" onClick={() => { setEditingNoteId(null); setEditingNoteText(''); }} disabled={saving} /></div>
                      </div>
                    ) : <p className="whitespace-pre-wrap text-sm text-slate-700">{note.text}</p>}
                  </div>
                ))}
              </div>
            )}

            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Work photos</h3>
              <span className="text-xs text-slate-400">{workPhotos.length} / {maxWorkPhotos} work photos</span>
            </div>
            {renderPhotoGallery(workPhotos, 'No work photos uploaded.')}
            {photoError && <p className="mt-3 text-xs text-rose-600" role="alert">{photoError}</p>}

            <div className="mt-5 space-y-3">
              <div className="flex items-center justify-between"><h3 className="text-sm font-bold text-slate-900">Work documents</h3><span className="text-xs text-slate-400">{job.attachments.length} files</span></div>
              {job.attachments.length ? job.attachments.map((attachment) => (
                <div key={attachment.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-3">
                  <div className="flex min-w-0 items-center gap-2"><HiOutlineDocumentText className="size-5 shrink-0 text-sky-600" /><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-800">{attachment.filename}</p><p className="text-xs text-slate-400">{attachment.uploadedByName} · {new Date(attachment.uploadedAt).toLocaleString()}</p></div></div>
                  <button type="button" onClick={() => void handleDownloadAttachment(attachment.id, attachment.filename)} className="shrink-0 text-xs font-semibold text-sky-600 hover:underline">Download</button>
                </div>
              )) : <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400">No documents uploaded.</p>}
              {attachmentError && <p className="text-xs text-rose-600" role="alert">{attachmentError}</p>}
              <p className="text-[11px] text-slate-400">PDF or image files · up to 25 MB each.</p>
            </div>
          </Card>

          <Card padding="p-6">
            <div className="mb-6 flex items-center justify-between"><h2 className="text-base font-bold text-slate-900">Diary</h2><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-500">Read-only</span></div>
            <div className="space-y-6">
              {job.diary.map((entry) => (
                <div key={entry.id} className="flex items-start gap-4"><div className={`mt-1.5 size-2.5 shrink-0 rounded-full ${dotColors[entry.color || 'slate'] || 'bg-slate-400'}`} /><div><h4 className="text-sm font-bold leading-tight text-slate-900">{entry.text}</h4><p className="mt-0.5 text-xs text-slate-500">{new Date(entry.time).toLocaleString()}</p></div></div>
              ))}
              {job.diary.length === 0 && <p className="text-sm text-slate-400">No diary entries yet.</p>}
            </div>
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-4">
          <Card padding="p-6">
            <h2 className="mb-4 text-base font-bold text-slate-900">Status</h2>
            <div className="mb-6 grid grid-cols-2 gap-2">
              {jobStatuses.map((status) => {
                const active = selectedStatus === status;
                return <button key={status} type="button" disabled={isArchived || saving} onClick={() => setSelectedStatus(status as JobStatus)} className={`cursor-pointer rounded-full px-3 py-2.5 text-xs font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-50 ${active ? 'bg-[#0ea5e9] text-white shadow-sm' : 'border border-slate-200/70 bg-slate-50 text-slate-700 hover:bg-slate-100'}`}>{status}</button>;
              })}
            </div>
            <ActionButton label="Save changes" onClick={() => void handleStatusSave()} className="w-full rounded-2xl py-3 font-bold" isLoading={saving} disabled={isArchived} />
            {job.completedAt && <p className="mt-3 text-xs text-slate-500">Completed {new Date(job.completedAt).toLocaleString()} by {job.completedByName || '—'}</p>}
          </Card>

          <Card padding="p-6">
            <div className="mb-4 flex items-center justify-between"><h2 className="text-base font-bold text-slate-900">Assigned to</h2>{canAssign && !isArchived && <button type="button" onClick={openAssign} className="cursor-pointer text-xs font-semibold text-[#0ea5e9] hover:underline">Change</button>}</div>
            {job.isAllTeam ? (
              <div className="rounded-2xl border border-sky-100 bg-sky-50 p-4"><p className="font-bold text-sky-800">Technician slot: open</p><p className="mt-1 text-xs text-sky-700">Available for one Technician to claim.</p></div>
            ) : (
              <div className="space-y-3">{job.assigned.map((member) => <div key={member.id} className="flex items-center gap-3"><Avatar name={member.name} initials={member.initials} color={member.color || 'brand'} /><span className="text-sm font-bold text-slate-900">{member.name}</span></div>)}</div>
            )}
            <div className="mt-3 border-t border-slate-100 pt-3 text-sm"><span className="font-medium text-slate-500">Manager</span><p className="mt-1 font-bold text-slate-900">{job.manager?.name || 'Unclaimed'}</p></div>
          </Card>

          <Card padding="p-6">
            <h2 className="mb-4 text-base font-bold text-slate-900">Client &amp; building</h2>
            <div className="flex items-center justify-between gap-2 text-sm"><span className="font-medium text-slate-500">Client</span><span className="text-right font-bold text-slate-900">{job.client || '—'}</span></div>
            <div className="mt-3 flex items-center justify-between gap-2 text-sm"><span className="font-medium text-slate-500">Building</span><span className="text-right font-bold text-slate-900">{job.building?.name || job.location || '—'}</span></div>
            <div className="mt-3 flex items-center justify-between gap-2 text-sm"><span className="font-medium text-slate-500">Source</span><span className="text-right font-bold text-slate-900">{job.source}</span></div>
          </Card>
        </div>
      </div>

      <ModalButton open={leakEditOpen} setOpen={setLeakEditOpen} title="Correct Original Leak Report">
        <form onSubmit={(event) => { event.preventDefault(); void handleSaveLeakOriginal(); }} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-600">Reporter first name *<input value={leakReporterFirst} onChange={(event) => setLeakReporterFirst(event.target.value)} maxLength={80} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" required disabled={saving} /></label>
            <label className="block text-xs font-semibold text-slate-600">Reporter last name *<input value={leakReporterLast} onChange={(event) => setLeakReporterLast(event.target.value)} maxLength={80} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" required disabled={saving} /></label>
            <label className="block text-xs font-semibold text-slate-600">Phone *<input value={leakReporterPhone} onChange={(event) => setLeakReporterPhone(event.target.value)} maxLength={40} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" required disabled={saving} /></label>
            <label className="block text-xs font-semibold text-slate-600">Email *<input type="email" value={leakReporterEmail} onChange={(event) => setLeakReporterEmail(event.target.value)} maxLength={254} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" required disabled={saving} /></label>
          </div>
          <label className="block text-xs font-semibold text-slate-600">Roof Section *<select value={leakRoofSectionId} onChange={(event) => setLeakRoofSectionId(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm" required disabled={saving}><option value="">Select Roof Section</option>{leakRoofSections.map((section) => <option key={section.id} value={section.id}>{section.label}</option>)}</select></label>
          <label className="block text-xs font-semibold text-slate-600">Severity<select value={leakSeverity} onChange={(event) => setLeakSeverity(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm" disabled={saving}><option value="">Not specified</option><option>Dripping</option><option>Active leak</option><option>Standing water</option><option>Not sure</option></select></label>
          <label className="block text-xs font-semibold text-slate-600">Description *<textarea value={leakDescription} onChange={(event) => setLeakDescription(event.target.value)} rows={4} minLength={10} maxLength={2000} required className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" disabled={saving} /></label>
          <ButtonContainer><ActionButton label="Cancel" variant="secondary" onClick={() => setLeakEditOpen(false)} disabled={saving} /><ActionButton label="Save correction" type="submit" isLoading={saving} /></ButtonContainer>
        </form>
      </ModalButton>

      <ModalButton open={customEditOpen} setOpen={setCustomEditOpen} title="Edit Custom Assignment">
        <form onSubmit={(event) => { event.preventDefault(); void handleSaveCustomDetails(); }} className="space-y-4">
          <label className="block text-xs font-semibold text-slate-600">Assignment title *
            <input value={customTitle} maxLength={120} onChange={(event) => setCustomTitle(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-medium text-slate-800 outline-none focus:border-sky-400" required disabled={saving} />
          </label>
          <label className="block text-xs font-semibold text-slate-600">Description
            <textarea value={customDescription} onChange={(event) => setCustomDescription(event.target.value)} rows={4} maxLength={4000} className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none focus:border-sky-400" disabled={saving} />
          </label>
          <ButtonContainer>
            <ActionButton label="Cancel" variant="secondary" onClick={() => setCustomEditOpen(false)} disabled={saving} />
            <ActionButton label="Save details" type="submit" isLoading={saving} />
          </ButtonContainer>
        </form>
      </ModalButton>

      <ModalButton open={noteOpen} setOpen={setNoteOpen} title="Add Work Note">
        <form onSubmit={noteForm.handleSubmit(handleAddNote)} className="space-y-4">
          <TextAreaField label="Note Details" fieldName="note" control={noteForm.control} rules={{ required: 'Note content is required' }} placeholder="Type your notes or observations here..." rows={4} />
          <ButtonContainer><ActionButton label="Cancel" variant="secondary" onClick={() => setNoteOpen(false)} disabled={saving} /><ActionButton label="Save Note" type="submit" isLoading={saving} /></ButtonContainer>
        </form>
      </ModalButton>

      {canAssign && (
        <ModalButton open={assignOpen} setOpen={setAssignOpen} title="Assign Job">
          <div className="space-y-4">
            <p className="text-xs text-slate-500">Choose one active Technician. A transfer replaces the previous Technician and does not change the Manager slot or job status.</p>
            <div className="space-y-2">
              {teamMembers.map((member) => (
                <label key={member.id} className="flex w-full items-center justify-between rounded-2xl border border-slate-200 p-3 text-left transition-colors hover:bg-slate-50">
                  <span className="flex items-center gap-3"><input type="checkbox" checked={selectedAssigneeIds.includes(member.id)} disabled={saving} onChange={(event) => toggleAssignee(member.id, event.target.checked)} /><Avatar name={member.name} /><span className="text-sm font-bold text-slate-900">{member.name}</span></span>
                </label>
              ))}
              {teamMembers.length === 0 && <p className="py-4 text-center text-sm text-slate-400">{teamLoading ? 'Loading Technicians…' : 'No active Technicians available.'}</p>}
            </div>
            <ButtonContainer>
              <ActionButton label="Close" variant="secondary" onClick={() => setAssignOpen(false)} disabled={saving} />
              <ActionButton label="Move to All Team" variant="secondary" onClick={() => void handleMoveToAllTeam()} isLoading={saving} />
              <ActionButton label="Save assignment" onClick={() => void handleReassign()} isLoading={saving} disabled={selectedAssigneeIds.length !== 1} />
            </ButtonContainer>
          </div>
        </ModalButton>
      )}
    </div>
  );
}

export default function JobDetailPage(props: { params: Promise<{ reference: string }> }) {
  return <React.Suspense fallback={<div className="p-8 text-slate-500">Loading job...</div>}><JobDetailContent {...props} /></React.Suspense>;
}
