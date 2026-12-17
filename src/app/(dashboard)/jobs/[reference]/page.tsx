'use client';

import React, { use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  HiArrowLeft,
  HiOutlinePhoto,
  HiOutlinePlus,
} from 'react-icons/hi2';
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
import type { TeamMemberItem } from '@/types/Team';

const allowedImageTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const maxPhotoSize = 5 * 1024 * 1024;
const maxPhotos = 10;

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
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="sr-only"
              disabled={disabled}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) onReplace(photo.id, file);
              }}
            />
          </label>
          <button type="button" disabled={disabled} onClick={() => onDelete(photo.id)} className="text-xs font-semibold text-rose-600 hover:underline disabled:opacity-50">
            Remove
          </button>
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
  const [selectedStatus, setSelectedStatus] = useState<JobStatus>('In Progress');
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [noteOpen, setNoteOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const reportUploadInputRef = useRef<HTMLInputElement>(null);
  const workUploadInputRef = useRef<HTMLInputElement>(null);

  const noteForm = useForm<{ note: string }>({ defaultValues: { note: '' } });

  const loadJob = useCallback(async () => {
    setLoading(true);
    try {
      const record = await jobsApi.get(reference);
      setJob(record);
      setSelectedStatus(record.status);
    } catch (error) {
      showNotification({ status: 'error', title: 'Unable to load job', message: getApiErrorMessage(error) });
      setJob(null);
    } finally {
      setLoading(false);
    }
  }, [reference, showNotification]);

  useEffect(() => {
    void loadJob();
    teamApi.list('active').then((response) => {
      setTeamMembers(response.data.filter((member) => member.role === 'Technician'));
    }).catch(() => setTeamMembers([]));
  }, [loadJob]);

  useEffect(() => {
    if (!job) return;
    let cancelled = false;
    const createdUrls: string[] = [];
    setPhotoUrls({});
    Promise.all(job.photos.map(async (photo) => {
      try {
        const blob = await jobsApi.photoBlob(reference, photo.id);
        const url = URL.createObjectURL(blob);
        if (cancelled) {
          URL.revokeObjectURL(url);
          return [photo.id, ''] as const;
        }
        createdUrls.push(url);
        return [photo.id, url] as const;
      } catch {
        return [photo.id, ''] as const;
      }
    })).then((entries) => {
      if (!cancelled) setPhotoUrls(Object.fromEntries(entries.filter(([, url]) => Boolean(url))));
    });
    return () => {
      cancelled = true;
      createdUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [job?.photos, reference]);

  const reportPhotos = useMemo(() => job?.photos.filter((photo) => photo.category === 'REPORT') ?? [], [job?.photos]);
  const workPhotos = useMemo(() => job?.photos.filter((photo) => photo.category === 'WORK') ?? [], [job?.photos]);
  const isArchived = Boolean(job?.archivedAt);

  const handleStatusSave = async () => {
    if (!job || isArchived) return;
    setSaving(true);
    try {
      const updated = await jobsApi.updateStatus(job.reference, selectedStatus);
      setJob(updated);
      showNotification({ status: 'success', title: 'Status updated', message: `${job.reference} status changed to ${selectedStatus}.` });
    } catch (error) {
      showNotification({ status: 'error', title: 'Status update failed', message: getApiErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  const handleAddNote = async (data: { note: string }) => {
    if (!job || !data.note.trim() || isArchived) return;
    setSaving(true);
    try {
      const updated = await jobsApi.addDiaryNote(job.reference, data.note.trim());
      setJob(updated);
      setNoteOpen(false);
      noteForm.reset();
      showNotification({ status: 'success', title: 'Note added', message: 'Note was successfully recorded in the job diary.' });
    } catch (error) {
      showNotification({ status: 'error', title: 'Note could not be saved', message: getApiErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  const validateFiles = (files: File[]) => {
    if (!job) return false;
    if (job.photos.length + files.length > maxPhotos) {
      setPhotoError(`A job can have at most ${maxPhotos} photos.`);
      return false;
    }
    const invalid = files.find((file) => !allowedImageTypes.includes(file.type) || file.size > maxPhotoSize);
    if (invalid) {
      setPhotoError('Use JPG, PNG, WEBP or GIF images up to 5 MB each.');
      return false;
    }
    setPhotoError('');
    return true;
  };

  const handleUploadPhotos = async (event: React.ChangeEvent<HTMLInputElement>, category: 'REPORT' | 'WORK') => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!job || files.length === 0 || !validateFiles(files) || isArchived) return;
    setSaving(true);
    try {
      const updated = await jobsApi.uploadPhotos(job.reference, files, category);
      setJob(updated);
      showNotification({ status: 'success', title: 'Photos uploaded', message: `${files.length} photo${files.length === 1 ? '' : 's'} added to ${job.reference}.` });
    } catch (error) {
      setPhotoError(getApiErrorMessage(error));
      showNotification({ status: 'error', title: 'Photo upload failed', message: getApiErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  const handleReplacePhoto = async (photoId: string, file: File) => {
    if (!job || isArchived) return;
    if (!allowedImageTypes.includes(file.type) || file.size > maxPhotoSize) {
      setPhotoError('Use JPG, PNG, WEBP or GIF images up to 5 MB.');
      return;
    }
    setPhotoError('');
    setSaving(true);
    try {
      const updated = await jobsApi.replacePhoto(job.reference, photoId, file);
      setJob(updated);
      showNotification({ status: 'success', title: 'Photo updated', message: 'The selected job photo has been replaced.' });
    } catch (error) {
      showNotification({ status: 'error', title: 'Photo update failed', message: getApiErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePhoto = async (photoId: string) => {
    if (!job || isArchived || !window.confirm('Remove this photo from the job?')) return;
    setSaving(true);
    try {
      await jobsApi.deletePhoto(job.reference, photoId);
      await loadJob();
      showNotification({ status: 'success', title: 'Photo removed', message: 'The photo has been removed from this job.' });
    } catch (error) {
      showNotification({ status: 'error', title: 'Photo removal failed', message: getApiErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  const handleReassign = async (member: TeamMemberItem) => {
    if (!job || isArchived) return;
    setSaving(true);
    try {
      const updated = await jobsApi.assign(job.reference, [member.id]);
      setJob(updated);
      setAssignOpen(false);
      showNotification({ status: 'success', title: 'Technician assigned', message: `${member.name} was assigned to ${job.reference}.` });
    } catch (error) {
      showNotification({ status: 'error', title: 'Assignment failed', message: getApiErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    if (!job || !window.confirm(`Archive ${job.reference}?`)) return;
    try {
      await jobsApi.archive(job.reference);
      showNotification({ status: 'success', title: 'Job archived', message: `${job.reference} has been archived.` });
      router.push('/jobs');
    } catch (error) {
      showNotification({ status: 'error', title: 'Archive failed', message: getApiErrorMessage(error) });
    }
  };

  const handleRestore = async () => {
    if (!job) return;
    try {
      await jobsApi.restore(job.reference);
      showNotification({ status: 'success', title: 'Job restored', message: `${job.reference} is active again.` });
      await loadJob();
    } catch (error) {
      showNotification({ status: 'error', title: 'Restore failed', message: getApiErrorMessage(error) });
    }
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
          {photos.map((photo) => (
            <PhotoTile
              key={photo.id}
              photo={photo}
              previewUrl={photoUrls[photo.id]}
              disabled={saving || isArchived}
              onReplace={handleReplacePhoto}
              onDelete={handleDeletePhoto}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs text-slate-400">
          <HiOutlinePhoto className="mx-auto mb-2 size-6" />{emptyText}
        </div>
      )}
    </div>
  );

  return (
    <div className="mx-auto min-w-0 max-w-[1400px] space-y-6 p-4 sm:p-6 lg:p-8">
      <div>
        <Link href="/jobs" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0ea5e9] hover:text-[#0284c7]">
          <HiArrowLeft className="size-3.5" /><span>Back to Jobs</span>
        </Link>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">{job.reference}</h1>
          <p className="mt-1 text-sm font-medium text-slate-500">{job.location} · {job.date}</p>
          <div className="mt-2.5 flex items-center gap-2">
            <Badge variant="status">{job.status}</Badge>
            {isArchived && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500">Archived</span>}
          </div>
        </div>
        <div className="flex items-center gap-3">
          {isArchived ? (
            <ActionButton label="Restore" variant="secondary" onClick={() => void handleRestore()} />
          ) : (
            <>
              <ActionButton label="Reassign" variant="secondary" onClick={() => setAssignOpen(true)} />
              <ActionButton label="Archive" variant="danger" onClick={() => void handleArchive()} />
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <Card padding="p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Avatar name={job.reporter} initials={job.reporterInitials} color="emerald" />
                <div>
                  <h3 className="text-sm font-bold leading-tight text-slate-900">{job.reporter}</h3>
                  <p className="text-xs text-slate-500">{job.reporterRole}</p>
                </div>
              </div>
              <span className="rounded-full border border-sky-100 bg-sky-50 px-3 py-1 text-xs font-semibold text-[#0ea5e9]">Original report · locked</span>
            </div>
            <p className="mb-5 text-sm leading-relaxed text-slate-700">{job.description}</p>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-slate-900">Report photos</h3>
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-400">{reportPhotos.length} report</span>
                {!isArchived && <button type="button" onClick={() => reportUploadInputRef.current?.click()} disabled={saving || job.photos.length >= maxPhotos} className="text-xs font-semibold text-sky-600 hover:underline disabled:opacity-50">Add report photo</button>}
                <input ref={reportUploadInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={(event) => void handleUploadPhotos(event, 'REPORT')} />
              </div>
            </div>
            {renderPhotoGallery(reportPhotos, 'No report photos uploaded.')}
          </Card>

          <Card padding="p-6">
            <h2 className="mb-4 text-base font-bold text-slate-900">Work accomplished</h2>
            <div className="mb-4 rounded-2xl border border-slate-100 bg-slate-50/90 p-4 text-sm leading-relaxed text-slate-700 whitespace-pre-wrap">{job.workNote || 'No work notes yet.'}</div>
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <ActionButton label="Add note" variant="secondary" icon={<HiOutlinePlus className="size-4" />} onClick={() => setNoteOpen(true)} disabled={isArchived} />
              <ActionButton label="Add photo" variant="secondary" icon={<HiOutlinePhoto className="size-4" />} onClick={() => workUploadInputRef.current?.click()} disabled={isArchived || saving || job.photos.length >= maxPhotos} />
              <input ref={workUploadInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={(event) => void handleUploadPhotos(event, 'WORK')} />
            </div>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Work photos</h3>
              <span className="text-xs text-slate-400">{job.photos.length} / {maxPhotos} total photos</span>
            </div>
            {renderPhotoGallery(workPhotos, 'No work photos uploaded.')}
            {photoError && <p className="mt-3 text-xs text-rose-600" role="alert">{photoError}</p>}
            <p className="mt-3 text-[11px] text-slate-400">JPG, PNG, WEBP or GIF · up to 5 MB per image · 10 photos per job. Replace or remove uploaded photos using the controls on each image.</p>
          </Card>

          <Card padding="p-6">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Diary</h2>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-500">Read-only</span>
            </div>
            <div className="space-y-6">
              {job.diary.map((entry) => (
                <div key={entry.id} className="flex items-start gap-4">
                  <div className={`mt-1.5 size-2.5 shrink-0 rounded-full ${dotColors[entry.color || 'slate'] || 'bg-slate-400'}`} />
                  <div>
                    <h4 className="text-sm font-bold leading-tight text-slate-900">{entry.text}</h4>
                    <p className="mt-0.5 text-xs text-slate-500">{new Date(entry.time).toLocaleString()}</p>
                  </div>
                </div>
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
                return (
                  <button key={status} type="button" disabled={isArchived || saving} onClick={() => setSelectedStatus(status as JobStatus)} className={`cursor-pointer rounded-full px-3 py-2.5 text-xs font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-50 ${active ? 'bg-[#0ea5e9] text-white shadow-sm' : 'border border-slate-200/70 bg-slate-50 text-slate-700 hover:bg-slate-100'}`}>
                    {status}
                  </button>
                );
              })}
            </div>
            <ActionButton label="Save changes" onClick={() => void handleStatusSave()} className="w-full rounded-2xl py-3 font-bold" isLoading={saving} disabled={isArchived} />
          </Card>

          <Card padding="p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Assigned to</h2>
              {!isArchived && <button type="button" onClick={() => setAssignOpen(true)} className="cursor-pointer text-xs font-semibold text-[#0ea5e9] hover:underline">Change</button>}
            </div>
            <div className="space-y-3">
              {job.assigned.map((member) => (
                <div key={member.id} className="flex items-center gap-3">
                  <Avatar name={member.name} initials={member.initials} color={member.color || 'brand'} />
                  <span className="text-sm font-bold text-slate-900">{member.name}</span>
                </div>
              ))}
              {job.assigned.length === 0 && <p className="text-sm text-slate-400">No technician assigned.</p>}
            </div>
          </Card>

          <Card padding="p-6">
            <h2 className="mb-4 text-base font-bold text-slate-900">Client</h2>
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="font-medium text-slate-500">Client</span>
              <span className="text-right font-bold text-slate-900">{job.client}</span>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2 text-sm">
              <span className="font-medium text-slate-500">Building</span>
              <span className="text-right font-bold text-slate-900">{job.location}</span>
            </div>
          </Card>
        </div>
      </div>

      <ModalButton open={noteOpen} setOpen={setNoteOpen} title="Add Diary Note">
        <form onSubmit={noteForm.handleSubmit(handleAddNote)} className="space-y-4">
          <TextAreaField label="Note Details" fieldName="note" control={noteForm.control} rules={{ required: 'Note content is required' }} placeholder="Type your notes or observations here..." rows={4} />
          <ButtonContainer>
            <ActionButton label="Cancel" variant="secondary" onClick={() => setNoteOpen(false)} disabled={saving} />
            <ActionButton label="Save Note" type="submit" isLoading={saving} />
          </ButtonContainer>
        </form>
      </ModalButton>

      <ModalButton open={assignOpen} setOpen={setAssignOpen} title="Reassign Technician">
        <div className="space-y-4">
          <p className="text-xs text-slate-500">Choose a technician to assign to {job.reference}.</p>
          <div className="space-y-2">
            {teamMembers.map((member) => (
              <button key={member.id} type="button" disabled={saving} onClick={() => void handleReassign(member)} className="flex w-full items-center justify-between rounded-2xl border border-slate-200 p-3 text-left transition-colors hover:bg-slate-50 disabled:opacity-50">
                <span className="flex items-center gap-3">
                  <Avatar name={member.name} />
                  <span className="text-sm font-bold text-slate-900">{member.name}</span>
                </span>
                <span className="text-xs font-semibold text-[#0ea5e9]">Assign</span>
              </button>
            ))}
            {teamMembers.length === 0 && <p className="py-4 text-center text-sm text-slate-400">No active technicians available.</p>}
          </div>
          <ButtonContainer>
            <ActionButton label="Close" variant="secondary" onClick={() => setAssignOpen(false)} />
          </ButtonContainer>
        </div>
      </ModalButton>
    </div>
  );
}

export default function JobDetailPage(props: { params: Promise<{ reference: string }> }) {
  return (
    <React.Suspense fallback={<div className="p-8 text-slate-500">Loading job...</div>}>
      <JobDetailContent {...props} />
    </React.Suspense>
  );
}
