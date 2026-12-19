'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useForm, useFieldArray, useWatch } from 'react-hook-form';
import { FiDroplet, FiHome, FiWind, FiTool, FiPlus, FiImage, FiX } from 'react-icons/fi';
import SelectFields from '../SelectFields';
import InputFields from '../InputFields';
import TextAreaField from '../TextAreaField';
import ButtonContainer from '../buttonContainer';
import ActionButton from '../actionButton';
import { jobTypes } from '@/context/JobsContext';
import { jobsApi, type JobType, type JobCreateValues } from '@/services/jobs.service';
import { buildingsApi } from '@/services/buildings.service';
import { clientsApi } from '@/services/clients.service';
import { roofSectionsApi } from '@/services/roof-sections.service';
import { hvacUnitsApi } from '@/services/hvac-units.service';
import { teamApi } from '@/services/team.service';
import { getApiErrorMessage } from '@/services/auth.service';
import { AUTH_SESSION_KEY, parseSessionUser } from '@/utils/authSession';
import type { JobItem } from '@/utils/lists';

interface JobFormFields {
  type: JobType;
  projectName: string;
  buildingId: string;
  clientId: string;
  roofSectionId: string;
  hvacUnitId: string;
  reporterFirstName: string;
  reporterLastName: string;
  reporterPhone: string;
  reporterEmail: string;
  severity: string;
  weather: string;
  notes: { text: string }[];
  assignmentMode: 'ALL_TEAM' | 'SELECTED_WORKERS';
  assignedUserIds: string[];
}

export interface JobBuildingOption {
  label: string;
  value: string;
  clientId: string | null;
  buildingType?: 'ROOFING' | 'HVAC' | 'BOTH';
}
export interface JobClientOption { label: string; value: string; }
export interface JobRoofSectionOption { label: string; value: string; buildingId: string; }
export interface JobHvacUnitOption { label: string; value: string; buildingId: string; }
export interface JobTechnicianOption { label: string; value: string; }

interface JobsFormProps {
  buildingOptions?: JobBuildingOption[];
  clientOptions?: JobClientOption[];
  roofSectionOptions?: JobRoofSectionOption[];
  hvacUnitOptions?: JobHvacUnitOption[];
  teamMemberOptions?: JobTechnicianOption[];
  onSubmit?: (values: JobCreateValues, photos: File[]) => Promise<void>;
  jobs?: JobItem[];
  setJobs?: React.Dispatch<React.SetStateAction<JobItem[]>>;
  showNotification?: (value: { status: 'success' | 'error' | 'info' | 'warning'; title: string; message: string }) => void;
  setCreateOpen: (open: boolean) => void;
  initialType?: JobType;
  isSubmitting?: boolean;
}

const typeIcons: Record<JobType, React.ReactNode> = {
  Leak: <FiDroplet size={18} />,
  'Roofing PM': <FiHome size={18} />,
  'HVAC PM': <FiWind size={18} />,
  'Custom Assignment': <FiTool size={18} />,
};
const allowedImageTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const maxPhotoSize = 15 * 1024 * 1024;
const severityOptions = [
  { label: 'Dripping', value: 'Dripping' },
  { label: 'Active leak', value: 'Active leak' },
  { label: 'Standing water', value: 'Standing water' },
  { label: 'Not sure', value: 'Not sure' },
];

export default function JobsForm({
  buildingOptions: suppliedBuildingOptions,
  clientOptions: suppliedClientOptions,
  roofSectionOptions: suppliedRoofSectionOptions,
  hvacUnitOptions: suppliedHvacUnitOptions,
  teamMemberOptions: suppliedTeamMemberOptions,
  onSubmit,
  setCreateOpen,
  initialType,
  isSubmitting = false,
  setJobs,
  showNotification,
}: JobsFormProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<File[]>([]);
  const [photoError, setPhotoError] = useState('');
  const [previews, setPreviews] = useState<string[]>([]);
  const [fallbackSaving, setFallbackSaving] = useState(false);
  const [requestError, setRequestError] = useState('');
  const [loadedBuildingOptions, setLoadedBuildingOptions] = useState<JobBuildingOption[]>([]);
  const [loadedClientOptions, setLoadedClientOptions] = useState<JobClientOption[]>([]);
  const [loadedRoofSectionOptions, setLoadedRoofSectionOptions] = useState<JobRoofSectionOption[]>([]);
  const [loadedHvacUnitOptions, setLoadedHvacUnitOptions] = useState<JobHvacUnitOption[]>([]);
  const [loadedTeamOptions, setLoadedTeamOptions] = useState<JobTechnicianOption[]>([]);
  const [userRole, setUserRole] = useState<'Admin' | 'Manager' | 'Worker' | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const buildingOptions = suppliedBuildingOptions ?? loadedBuildingOptions;
  const clientOptions = suppliedClientOptions ?? loadedClientOptions;
  const roofSectionOptions = suppliedRoofSectionOptions ?? loadedRoofSectionOptions;
  const hvacUnitOptions = suppliedHvacUnitOptions ?? loadedHvacUnitOptions;
  const teamMemberOptions = suppliedTeamMemberOptions ?? loadedTeamOptions;
  const submitting = isSubmitting || fallbackSaving;
  const create = useForm<JobFormFields>({
    defaultValues: {
      type: initialType ?? 'Leak',
      projectName: '', buildingId: '', clientId: '', roofSectionId: '', hvacUnitId: '',
      reporterFirstName: '', reporterLastName: '', reporterPhone: '', reporterEmail: '',
      severity: '', weather: '', notes: [{ text: '' }],
      assignmentMode: 'ALL_TEAM', assignedUserIds: [],
    },
  });
  const { control, handleSubmit, setValue, reset, formState } = create;
  const { fields, append, remove } = useFieldArray({ control, name: 'notes' });
  const values = useWatch({ control });
  const jobType = values.type;
  const selectedBuildingId = values.buildingId;
  const isLeak = jobType === 'Leak';
  const isRoofingPm = jobType === 'Roofing PM';
  const isHvacPm = jobType === 'HVAC PM';
  const isCustom = jobType === 'Custom Assignment';
  const maxPhotos = isLeak ? 10 : 200;
  const requiresBuilding = !isCustom;
  const selectedIds = values.assignedUserIds ?? [];
  const compatibleBuildingOptions = useMemo(() => {
    if (isLeak || isRoofingPm) return buildingOptions.filter((item) => item.buildingType === 'ROOFING' || item.buildingType === 'BOTH');
    if (isHvacPm) return buildingOptions.filter((item) => item.buildingType === 'HVAC' || item.buildingType === 'BOTH');
    return buildingOptions;
  }, [buildingOptions, isLeak, isRoofingPm, isHvacPm]);
  const selectedWorkerNames = useMemo(() => teamMemberOptions.filter((member) => selectedIds.includes(member.value)).map((member) => member.label), [teamMemberOptions, selectedIds]);
  const visibleJobTypes = useMemo(
    () => jobTypes.filter((type) => type !== 'Custom Assignment' || userRole === 'Admin' || userRole === 'Manager'),
    [userRole],
  );
  const sectionsForBuilding = roofSectionOptions.filter((item) => item.buildingId === selectedBuildingId);
  const unitsForBuilding = hvacUnitOptions.filter((item) => item.buildingId === selectedBuildingId);

  useEffect(() => {
    try {
      const stored = window.sessionStorage.getItem(AUTH_SESSION_KEY);
      const currentUser = parseSessionUser(stored);
      const currentRole = currentUser?.role;
      setUserRole(currentRole === 'Admin' || currentRole === 'Manager' || currentRole === 'Worker' ? currentRole : null);
    } catch {
      setUserRole(null);
    } finally {
      setSessionLoaded(true);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const needsBuildings = suppliedBuildingOptions === undefined;
    const needsClients = suppliedClientOptions === undefined;
    const needsSections = suppliedRoofSectionOptions === undefined;
    const needsUnits = suppliedHvacUnitOptions === undefined;
    const needsTeam = suppliedTeamMemberOptions === undefined;
    if (!(needsBuildings || needsClients || needsSections || needsUnits || needsTeam)) return;

    Promise.all([
      needsBuildings ? buildingsApi.list({ status: 'active', page: 1, limit: 100 }) : Promise.resolve(null),
      needsClients ? clientsApi.list({ status: 'active', page: 1, limit: 100 }) : Promise.resolve(null),
      needsSections ? roofSectionsApi.list({ status: 'active', page: 1, limit: 100 }) : Promise.resolve(null),
      needsUnits ? hvacUnitsApi.list({ status: 'active', page: 1, limit: 100 }) : Promise.resolve(null),
      needsTeam ? teamApi.list('active').catch(() => ({ data: [] })) : Promise.resolve(null),
    ]).then(([buildings, clients, sections, units, team]) => {
      if (cancelled) return;
      if (buildings) setLoadedBuildingOptions(buildings.data.map((item) => ({ label: item.address ? `${item.name} — ${item.address}` : item.name, value: item.id, clientId: item.clientId, buildingType: item.type })));
      if (clients) setLoadedClientOptions(clients.data.map((item) => ({ label: item.name, value: item.id })));
      if (sections) setLoadedRoofSectionOptions(sections.data.map((item) => ({ label: `${item.label} · ${item.building.name}`, value: item.id, buildingId: item.building.id })));
      if (units) setLoadedHvacUnitOptions(units.data.map((item) => ({ label: `${item.name} · ${item.building.name}`, value: item.id, buildingId: item.buildingId })));
      if (team) setLoadedTeamOptions(team.data.filter((member) => member.role === 'Technician' && member.activeStatus === 'Active').map((member) => ({ label: member.name, value: member.id })));
    }).catch((error) => {
      if (!cancelled) setRequestError(getApiErrorMessage(error));
    });
    return () => { cancelled = true; };
  }, [suppliedBuildingOptions, suppliedClientOptions, suppliedRoofSectionOptions, suppliedHvacUnitOptions, suppliedTeamMemberOptions]);

  useEffect(() => {
    const building = buildingOptions.find((item) => item.value === selectedBuildingId);
    if (building) setValue('clientId', building.clientId || '', { shouldValidate: true });
    if (isCustom && !selectedBuildingId) setValue('clientId', '');
  }, [selectedBuildingId, buildingOptions, setValue, isCustom]);

  useEffect(() => {
    const urls = photos.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [photos]);

  const changeType = (type: JobType) => {
    setValue('type', type, { shouldDirty: true });
    setValue('roofSectionId', '');
    setValue('hvacUnitId', '');
  };

  const handlePhotos = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    setPhotoError('');
    if (photos.length + files.length > maxPhotos) { setPhotoError(`A job can have at most ${maxPhotos} photos.`); return; }
    const invalid = files.find((file) => !allowedImageTypes.includes(file.type) || file.size > maxPhotoSize);
    if (invalid) { setPhotoError('Use JPG, PNG, WEBP or GIF images up to 15 MB each.'); return; }
    setPhotos((previous) => [...previous, ...files]);
  };

  const submit = async (form: JobFormFields) => {
    const notes = form.notes.map((note) => note.text.trim()).filter(Boolean);
    const description = notes[0] || '';
    if (isLeak && description.length < 10) {
      setRequestError('Describe what you see and where (at least 10 characters).');
      return;
    }
    if (isCustom && form.assignmentMode === 'SELECTED_WORKERS' && form.assignedUserIds.length === 0) {
      setRequestError('Select at least one active Technician or choose All Team.');
      return;
    }
    setRequestError('');
    const payload: JobCreateValues = {
      type: form.type,
      projectName: isCustom ? form.projectName.trim() : undefined,
      title: isCustom ? form.projectName.trim() : undefined,
      buildingId: form.buildingId || undefined,
      clientId: form.clientId || undefined,
      description,
      notes,
      isAllTeam: !isCustom || form.assignmentMode === 'ALL_TEAM',
      assignedUserIds: isCustom && form.assignmentMode === 'SELECTED_WORKERS' ? form.assignedUserIds : undefined,
      roofSectionId: form.roofSectionId || undefined,
      hvacUnitId: form.hvacUnitId || undefined,
      reporterFirstName: userRole === 'Admin' ? undefined : form.reporterFirstName.trim() || undefined,
      reporterLastName: userRole === 'Admin' ? undefined : form.reporterLastName.trim() || undefined,
      reporterPhone: userRole === 'Admin' ? undefined : form.reporterPhone.trim() || undefined,
      reporterEmail: userRole === 'Admin' ? undefined : form.reporterEmail.trim() || undefined,
      severity: form.severity || undefined,
      weather: form.weather.trim() || undefined,
    };
    try {
      setFallbackSaving(!onSubmit);
      if (onSubmit) {
        await onSubmit(payload, photos);
      } else {
        const created = await jobsApi.create(payload);
        let photoFailed = false;
        if (photos.length) {
          try { await jobsApi.uploadPhotos(created.reference, photos, 'REPORT'); }
          catch { photoFailed = true; }
        }
        if (setJobs) setJobs((previous) => [created, ...previous]);
        setCreateOpen(false);
        showNotification?.({
          status: photoFailed ? 'warning' : 'success',
          title: photoFailed ? 'Job created; photo upload failed' : 'Job created',
          message: photoFailed ? `${created.reference} was created, but its photos need to be retried from Job Details.` : `${created.reference} was created in ${created.isAllTeam ? 'All Team' : `${created.assigned.length} assignment(s)`}.`,
        });
      }
      reset(); setPhotos([]); setPhotoError('');
    } catch (error) {
      setRequestError(getApiErrorMessage(error));
      if (!onSubmit) showNotification?.({ status: 'error', title: 'Job creation failed', message: getApiErrorMessage(error) });
    } finally {
      setFallbackSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(submit)} className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Add Job</h2>
        <p className="text-sm text-slate-400">New jobs start in All Team. Managers can assign one or more workers later.</p>
      </div>

      <div className="grid grid-cols-2 gap-3" role="group" aria-label="Job type">
        {visibleJobTypes.map((type) => {
          const selected = jobType === type;
          return (
            <button key={type} type="button" aria-pressed={selected} disabled={submitting}
              onClick={() => changeType(type)}
              className={`flex items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left transition-colors ${selected ? 'border-sky-400 bg-sky-100' : 'border-transparent bg-slate-100 hover:bg-sky-50'}`}>
              <span className={`flex h-9 w-9 items-center justify-center rounded-xl bg-white ${selected ? 'text-sky-500' : 'text-slate-500'}`}>{typeIcons[type]}</span>
              <span className="text-sm font-semibold text-slate-900">{type}</span>
            </button>
          );
        })}
      </div>

      {isCustom && (
        <InputFields
          label="Assignment title"
          fieldName="projectName" control={control} error={formState.errors.projectName}
          rules={{ required: 'Assignment title is required', maxLength: { value: 120, message: 'Title must be 120 characters or fewer' } }}
          placeholder="e.g. Replace gutter at loading dock" disabled={submitting}
        />
      )}

      {requiresBuilding && (
        <SelectFields label="Building" fieldName="buildingId" control={control} error={formState.errors.buildingId}
          rules={{ required: 'Building is required' }} placeholder="Select Building" options={compatibleBuildingOptions} disabled={submitting} />
      )}
      {isCustom && (
        <SelectFields label="Building (optional)" fieldName="buildingId" control={control}
          placeholder="No building / choose a building" options={compatibleBuildingOptions} disabled={submitting} />
      )}

      {selectedBuildingId && values.clientId && (
        <p className="-mt-2 text-xs text-slate-500">Client: {clientOptions.find((item) => item.value === values.clientId)?.label || 'Linked client'}</p>
      )}

      {(isLeak || isRoofingPm) && (
        <SelectFields label={isLeak ? 'Roof section *' : 'Inspection roof section *'} fieldName="roofSectionId" control={control}
          error={formState.errors.roofSectionId} rules={{ required: 'Select a roof section' }}
          placeholder={selectedBuildingId ? 'Select roof section' : 'Select a building first'}
          options={sectionsForBuilding.map(({ label, value }) => ({ label, value }))} disabled={submitting || !selectedBuildingId} />
      )}
      {isHvacPm && (
        <SelectFields label="HVAC unit *" fieldName="hvacUnitId" control={control}
          error={formState.errors.hvacUnitId} rules={{ required: 'Select an HVAC unit' }}
          placeholder={selectedBuildingId ? 'Select HVAC unit' : 'Select a building first'}
          options={unitsForBuilding.map(({ label, value }) => ({ label, value }))} disabled={submitting || !selectedBuildingId} />
      )}
      {isCustom && (
        <div className="space-y-3 rounded-2xl border border-slate-100 bg-slate-50 p-3">
          <p className="text-sm font-semibold text-slate-700">Initial assignment</p>
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="inline-flex items-center gap-2"><input type="radio" value="ALL_TEAM" checked={values.assignmentMode === 'ALL_TEAM'} onChange={() => { setValue('assignmentMode', 'ALL_TEAM'); setValue('assignedUserIds', []); }} disabled={submitting} />All Team</label>
            <label className="inline-flex items-center gap-2"><input type="radio" value="SELECTED_WORKERS" checked={values.assignmentMode === 'SELECTED_WORKERS'} onChange={() => setValue('assignmentMode', 'SELECTED_WORKERS')} disabled={submitting} />Selected workers</label>
          </div>
          {values.assignmentMode === 'SELECTED_WORKERS' && (
            <div className="space-y-2">
              {teamMemberOptions.length ? teamMemberOptions.map((member) => (
                <label key={member.value} className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={selectedIds.includes(member.value)} disabled={submitting} onChange={(event) => {
                    const next = event.target.checked ? [...selectedIds, member.value] : selectedIds.filter((id) => id !== member.value);
                    setValue('assignedUserIds', next, { shouldDirty: true });
                  }} />
                  {member.label}
                </label>
              )) : <p className="text-xs text-slate-500">No active technicians are available to assign.</p>}
              {selectedWorkerNames.length > 0 && <p className="text-xs text-slate-500">Selected: {selectedWorkerNames.join(', ')}</p>}
            </div>
          )}
        </div>
      )}

      {isLeak && (
        <>
          {!sessionLoaded ? (
            <p className="text-xs text-slate-500">Loading signed-in profile…</p>
          ) : userRole === 'Admin' ? (
            <div className="rounded-2xl border border-sky-100 bg-sky-50 p-3 text-sm text-sky-800">
              Reporter contact details will be recorded automatically from your Admin profile.
              <span className="mt-1 block text-xs text-sky-700">Manage your name, email and phone in Team → open your Admin profile.</span>
            </div>
          ) : (
            <div className="space-y-3 rounded-2xl border border-slate-100 bg-slate-50 p-3">
              <p className="text-sm font-semibold text-slate-700">Reporter contact details</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <InputFields label="First name *" fieldName="reporterFirstName" control={control} rules={{ required: 'Reporter first name is required' }} placeholder="First name" disabled={submitting} />
                <InputFields label="Last name *" fieldName="reporterLastName" control={control} rules={{ required: 'Reporter last name is required' }} placeholder="Last name" disabled={submitting} />
                <InputFields label="Phone *" fieldName="reporterPhone" control={control} rules={{ required: 'Reporter phone is required', pattern: { value: /^\+?[\d\s().-]+$/, message: 'Enter a valid phone number' } }} placeholder="Phone number" disabled={submitting} />
                <InputFields label="Email *" fieldName="reporterEmail" type="email" control={control} rules={{ required: 'Reporter email is required', pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Enter a valid email address' } }} placeholder="Email address" disabled={submitting} />
              </div>
            </div>
          )}
          <SelectFields label="Severity" fieldName="severity" control={control} placeholder="Select severity" options={severityOptions} disabled={submitting} />
        </>
      )}
      {isRoofingPm && <InputFields label="Weather" fieldName="weather" control={control} placeholder="e.g. Clear, 72°F" disabled={submitting} />}

      <div className="space-y-2">
        <label className="text-sm font-medium text-slate-500">{isCustom ? 'Description (optional)' : isLeak ? 'What is happening? *' : 'Notes'}</label>
        {fields.map((field, index) => (
          <div key={field.id} className="relative">
            <TextAreaField label="" fieldName={`notes.${index}.text` as const} control={control}
              placeholder={isCustom ? 'Describe the assignment...' : isLeak ? 'Describe what you see and where...' : 'Add inspection or maintenance notes...'} rows={2} />
            {fields.length > 1 && <button type="button" disabled={submitting} onClick={() => remove(index)} aria-label={`Remove note ${index + 1}`} className="absolute right-2 top-2 rounded-full p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-600"><FiX size={14} /></button>}
          </div>
        ))}
        {!isCustom && <button type="button" disabled={submitting} onClick={() => append({ text: '' })} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-50"><FiPlus size={16} /> Add note</button>}
      </div>

      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={submitting || photos.length >= maxPhotos} onClick={() => fileInputRef.current?.click()} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-50"><FiImage size={16} /> Add photo</button>
        <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={handlePhotos} />
      </div>
      {requestError && <p className="text-xs text-rose-600" role="alert">{requestError}</p>}
      {photoError && <p className="text-xs text-rose-600" role="alert">{photoError}</p>}
      {photos.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-500">{photos.length} photo{photos.length === 1 ? '' : 's'} selected (max {maxPhotos})</p>
          <div className="flex flex-wrap gap-2">
            {photos.map((file, index) => <div key={`${file.name}-${index}`} className="relative h-16 w-16"><img src={previews[index]} alt={file.name} className="h-full w-full rounded-lg object-cover" /><button type="button" disabled={submitting} onClick={() => setPhotos((previous) => previous.filter((_, itemIndex) => itemIndex !== index))} aria-label={`Remove ${file.name}`} className="absolute -right-1 -top-1 rounded-full bg-slate-800 p-0.5 text-white"><FiX size={12} /></button></div>)}
          </div>
        </div>
      )}
      <ButtonContainer>
        <ActionButton label="Cancel" variant="secondary" onClick={() => setCreateOpen(false)} disabled={submitting} />
        <ActionButton label="Create Job" type="submit" isLoading={submitting} disabled={!sessionLoaded} />
      </ButtonContainer>
    </form>
  );
}
