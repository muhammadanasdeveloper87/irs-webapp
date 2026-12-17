"use client";

import React, { useEffect, useRef, useState } from 'react';
import { useForm, useFieldArray, useWatch } from 'react-hook-form';
import { FiDroplet, FiHome, FiWind, FiTool, FiPlus, FiImage, FiX } from 'react-icons/fi';
import SelectFields from '../SelectFields';
import InputFields from '../InputFields';
import TextAreaField from '../TextAreaField';
import ButtonContainer from '../buttonContainer';
import ActionButton from '../actionButton';
import { jobTypes } from '@/context/JobsContext';
import type { JobType, JobCreateValues } from '@/services/jobs.service';

interface JobFormFields {
  type: JobType;
  projectName: string;
  buildingId: string;
  clientId: string;
  notes: { text: string }[];
}

export interface JobBuildingOption {
  label: string;
  value: string;
  clientId: string | null;
}

export interface JobClientOption {
  label: string;
  value: string;
}

interface JobsFormProps {
  buildingOptions: JobBuildingOption[];
  clientOptions: JobClientOption[];
  onSubmit: (values: JobCreateValues, photos: File[]) => Promise<void>;
  setCreateOpen: (open: boolean) => void;
  initialType?: JobType;
  isSubmitting?: boolean;
}

const typeIcons: Record<string, React.ReactNode> = {
  Leak: <FiDroplet size={18} />,
  'Roofing PM': <FiHome size={18} />,
  'HVAC PM': <FiWind size={18} />,
  Custom: <FiTool size={18} />,
};

const allowedImageTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const maxPhotoSize = 5 * 1024 * 1024;
const maxPhotos = 10;

export default function JobsForm({
  buildingOptions,
  clientOptions,
  onSubmit,
  setCreateOpen,
  initialType,
  isSubmitting = false,
}: JobsFormProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<File[]>([]);
  const [photoError, setPhotoError] = useState('');
  const [previews, setPreviews] = useState<string[]>([]);

  const create = useForm<JobFormFields>({
    defaultValues: {
      type: initialType ?? 'Leak',
      projectName: '',
      buildingId: '',
      clientId: '',
      notes: [{ text: '' }],
    },
  });

  const { control, handleSubmit, setValue, reset, formState } = create;
  const { fields, append, remove } = useFieldArray({ control, name: 'notes' });
  const jobType = useWatch({ control, name: 'type' });
  const selectedBuildingId = useWatch({ control, name: 'buildingId' });

  useEffect(() => {
    const building = buildingOptions.find((item) => item.value === selectedBuildingId);
    if (building?.clientId) {
      setValue('clientId', building.clientId, { shouldValidate: true });
    }
  }, [selectedBuildingId, buildingOptions, setValue]);

  useEffect(() => {
    const urls = photos.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [photos]);

  const handlePhotos = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    setPhotoError('');
    if (photos.length + files.length > maxPhotos) {
      setPhotoError(`A job can have at most ${maxPhotos} photos.`);
      return;
    }
    const invalid = files.find((file) => !allowedImageTypes.includes(file.type) || file.size > maxPhotoSize);
    if (invalid) {
      setPhotoError('Use JPG, PNG, WEBP or GIF images up to 5 MB each.');
      return;
    }
    setPhotos((previous) => [...previous, ...files]);
  };

  const submit = async (form: JobFormFields) => {
    const notes = form.notes.map((note) => note.text.trim()).filter(Boolean);
    try {
      await onSubmit({
        type: form.type,
        projectName: form.projectName.trim(),
        buildingId: form.buildingId,
        clientId: form.clientId,
        notes,
      }, photos);
      reset();
      setPhotos([]);
      setPhotoError('');
    } catch {
      // Keep the entered values and selected files so the user can retry.
    }
  };

  return (
    <form onSubmit={handleSubmit(submit)} className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Add Job</h2>
        <p className="text-sm text-slate-400">Create a job and link it to a building and client.</p>
      </div>

      <div className="grid grid-cols-2 gap-3" role="group" aria-label="Job type">
        {jobTypes.map((type) => {
          const selected = jobType === type;
          return (
            <button
              key={type}
              type="button"
              aria-pressed={selected}
              disabled={isSubmitting}
              onClick={() => setValue('type', type as JobType, { shouldDirty: true })}
              className={`flex items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left transition-colors ${selected ? 'border-sky-400 bg-sky-100' : 'border-transparent bg-slate-100 hover:bg-sky-50'}`}
            >
              <span className={`flex h-9 w-9 items-center justify-center rounded-xl bg-white ${selected ? 'text-sky-500' : 'text-slate-500'}`}>
                {typeIcons[type]}
              </span>
              <span className="text-sm font-semibold text-slate-900">{type}</span>
            </button>
          );
        })}
      </div>

      <InputFields
        label="Project Name"
        fieldName="projectName"
        control={control}
        error={formState.errors.projectName}
        rules={{ required: 'Project name is required' }}
        placeholder="e.g. Harbor Bistro Punch Merchant"
        disabled={isSubmitting}
      />

      <SelectFields
        label="Building"
        fieldName="buildingId"
        control={control}
        error={formState.errors.buildingId}
        rules={{ required: 'Building is required' }}
        placeholder="Select Building"
        options={buildingOptions}
        disabled={isSubmitting}
      />

      <SelectFields
        label="Client"
        fieldName="clientId"
        control={control}
        error={formState.errors.clientId}
        rules={{ required: 'Client is required' }}
        placeholder="Select client"
        options={clientOptions}
        disabled={isSubmitting}
      />

      <div className="space-y-2">
        <label className="text-sm font-medium text-slate-500">Notes</label>
        {fields.map((field, index) => (
          <div key={field.id} className="relative">
            <TextAreaField
              label=""
              fieldName={`notes.${index}.text` as const}
              control={control}
              placeholder="Add details about the issue..."
              rows={2}
            />
            {fields.length > 1 && (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => remove(index)}
                aria-label={`Remove note ${index + 1}`}
                className="absolute right-2 top-2 rounded-full p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
              >
                <FiX size={14} />
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => append({ text: '' })}
          className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-50"
        >
          <FiPlus size={16} /> Add note
        </button>
        <button
          type="button"
          disabled={isSubmitting || photos.length >= maxPhotos}
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-50"
        >
          <FiImage size={16} /> Add photo
        </button>
        <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={handlePhotos} />
      </div>

      {photoError && <p className="text-xs text-rose-600" role="alert">{photoError}</p>}
      {photos.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-500">{photos.length} photo{photos.length === 1 ? '' : 's'} selected (max {maxPhotos})</p>
          <div className="flex flex-wrap gap-2">
            {photos.map((file, index) => (
              <div key={`${file.name}-${index}`} className="relative h-16 w-16">
                <img src={previews[index]} alt={file.name} className="h-full w-full rounded-lg object-cover" />
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setPhotos((previous) => previous.filter((_, itemIndex) => itemIndex !== index))}
                  aria-label={`Remove ${file.name}`}
                  className="absolute -right-1 -top-1 rounded-full bg-slate-800 p-0.5 text-white"
                >
                  <FiX size={12} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <ButtonContainer>
        <ActionButton label="Cancel" variant="secondary" onClick={() => setCreateOpen(false)} disabled={isSubmitting} />
        <ActionButton label="Create Job" type="submit" isLoading={isSubmitting} />
      </ButtonContainer>
    </form>
  );
}
