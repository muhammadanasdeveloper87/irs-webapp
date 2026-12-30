'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { FiCheck, FiImage, FiRefreshCw, FiUploadCloud } from 'react-icons/fi';
import type { ClientRecord } from '@/services/clients.service';
import { buildingsApi, getApiErrorMessage, type BuildingFormValues, type BuildingRecord } from '@/services/buildings.service';

interface BuildingFormProps {
  initialBuilding: BuildingRecord | null;
  clients: ClientRecord[];
  onSubmit: (values: BuildingFormValues, images: File[]) => Promise<void>;
  onCancel: () => void;
  isSubmitting: boolean;
}

const fieldClassName = 'mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-100 disabled:bg-slate-50';
const labelClassName = 'block text-xs font-semibold text-slate-600';

function RoofDiagramUpload({ building }: { building: BuildingRecord }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const previewRef = useRef<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const replacePreview = useCallback((next: string | null) => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = next;
    setPreview(next);
  }, []);

  useEffect(() => {
    let cancelled = false;
    buildingsApi.getRoofDiagram(building.id).then((blob) => {
      if (cancelled) return;
      replacePreview(URL.createObjectURL(blob));
    }).catch(() => {
      if (!cancelled) replacePreview(null);
    });
    return () => {
      cancelled = true;
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    };
  }, [building.id, replacePreview]);

  const upload = async (file?: File) => {
    if (!file) return;
    const allowed = ['image/jpeg', 'image/png'].includes(file.type)
      || /\.(jpe?g|png)$/i.test(file.name);
    if (!allowed) { setError('Choose a JPG or PNG image.'); return; }
    if (file.size > 25 * 1024 * 1024) { setError('The roof diagram must be 25 MB or smaller.'); return; }
    setUploading(true);
    setProgress(0);
    setError('');
    setMessage('');
    try {
      await buildingsApi.uploadRoofDiagram(building.id, file, setProgress);
      replacePreview(URL.createObjectURL(file));
      setMessage('Roof diagram uploaded. It will now appear in the Custodian Portal.');
    } catch (uploadError) {
      setError(getApiErrorMessage(uploadError));
    } finally {
      setUploading(false);
      setProgress(0);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <div className="flex items-center justify-between gap-3">
        <div><p className="text-sm font-bold text-slate-800">Labelled roof diagram</p><p className="mt-1 text-xs text-slate-500">JPG or PNG · maximum 25 MB · labels in the image should match this building's active roof section names.</p></div>
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white text-sky-600"><FiImage /></span>
      </div>
      {preview ? <img src={preview} alt={`Roof diagram for ${building.name}`} className="mt-3 max-h-52 w-full rounded-xl border border-slate-200 bg-white object-contain" /> : <div className="mt-3 grid min-h-24 place-items-center rounded-xl border border-dashed border-slate-300 bg-white text-xs font-medium text-slate-400">No roof diagram uploaded.</div>}
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,.jpg,.jpeg,.png" className="sr-only" onChange={(event) => void upload(event.target.files?.[0])} />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => inputRef.current?.click()} disabled={uploading} className="inline-flex items-center gap-2 rounded-full bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-50"><FiUploadCloud />{preview ? 'Replace diagram' : 'Upload diagram'}</button>
        {uploading && <span className="text-xs font-semibold text-slate-500">Uploading {progress}%</span>}
        {message && <span role="status" className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700"><FiCheck />{message}</span>}
      </div>
      {uploading && <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200"><div className="h-full bg-sky-500 transition-all" style={{ width: `${progress}%` }} /></div>}
      {error && <div className="mt-2 flex items-center justify-between gap-2 text-xs text-rose-600"><span role="alert">{error}</span><button type="button" onClick={() => inputRef.current?.click()} className="inline-flex shrink-0 items-center gap-1 font-bold underline"><FiRefreshCw />Try again</button></div>}
    </div>
  );
}

export default function BuildingForm({ initialBuilding, clients, onSubmit, onCancel, isSubmitting }: BuildingFormProps) {
  const form = useForm<BuildingFormValues>({
    defaultValues: {
      name: initialBuilding?.name ?? '',
      address: initialBuilding?.address ?? '',
      clientId: initialBuilding?.clientId ?? '',
      type: initialBuilding?.type ?? 'ROOFING',
    },
  });
  const selectedType = form.watch('type');
  const [selectedImages, setSelectedImages] = useState<File[]>([]);
  const [imageError, setImageError] = useState('');
  const existingImageCount = initialBuilding?.images?.length ?? 0;

  return (
    <form onSubmit={form.handleSubmit((values) => onSubmit(values, selectedImages))} className="space-y-5">
      <div>
        <label className={labelClassName} htmlFor="building-name">Building name *</label>
        <input id="building-name" {...form.register('name', { required: 'Building name is required.', maxLength: { value: 160, message: 'Use 160 characters or fewer.' } })} className={fieldClassName} placeholder="e.g. Harbor Plaza" disabled={isSubmitting} />
        {form.formState.errors.name && <p className="mt-1 text-xs text-rose-600">{form.formState.errors.name.message}</p>}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClassName} htmlFor="building-address">Address</label>
          <input id="building-address" {...form.register('address', { maxLength: { value: 500, message: 'Use 500 characters or fewer.' } })} className={fieldClassName} placeholder="Street address" disabled={isSubmitting} />
          {form.formState.errors.address && <p className="mt-1 text-xs text-rose-600">{form.formState.errors.address.message}</p>}
        </div>
        <div>
          <label className={labelClassName} htmlFor="building-type">Service type *</label>
          <select id="building-type" {...form.register('type', { required: true })} className={fieldClassName} disabled={isSubmitting}>
            <option value="ROOFING">Roofing</option><option value="HVAC">HVAC</option><option value="BOTH">Roofing + HVAC</option>
          </select>
        </div>
      </div>

      <div>
        <label className={labelClassName} htmlFor="building-client">Linked client</label>
        <select id="building-client" {...form.register('clientId')} className={fieldClassName} disabled={isSubmitting}>
          <option value="">No client assigned</option>
          {clients.map((client) => <option key={client.id} value={client.id}>{client.contactName}</option>)}
        </select>
        <p className="mt-1 text-xs text-slate-400">Only active clients can be linked to a building.</p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
        <div><p className="text-sm font-bold text-slate-800">Building photos</p><p className="mt-1 text-xs text-slate-500">Optional · JPG, PNG or WEBP · max 500 KB each · up to 10 photos per building. Photos are shown in the Client Portal gallery. Existing: {existingImageCount}/10.</p></div>
        {initialBuilding?.images?.length ? <ul className="space-y-1 text-xs text-slate-600">{initialBuilding.images.map((image) => <li key={image.id}>✓ {image.filename}</li>)}</ul> : null}
        <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={isSubmitting || existingImageCount + selectedImages.length >= 10} onChange={(event) => { const files = Array.from(event.target.files ?? []); event.target.value = ''; const valid = files.every((file) => ['image/jpeg','image/png','image/webp'].includes(file.type) && file.size <= 500 * 1024); if (!valid) { setImageError('Use JPG, PNG or WEBP images up to 500 KB each.'); return; } if (existingImageCount + selectedImages.length + files.length > 10) { setImageError('A building can have at most 10 images.'); return; } setImageError(''); setSelectedImages((current) => [...current, ...files]); }} className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-full file:border-0 file:bg-sky-600 file:px-4 file:py-2 file:text-xs file:font-bold file:text-white" />
        {selectedImages.length > 0 && <p className="text-xs text-slate-600">New uploads: {selectedImages.map((file) => file.name).join(', ')}</p>}
        {imageError && <p role="alert" className="text-xs text-rose-600">{imageError}</p>}
      </div>

      {initialBuilding && selectedType !== 'HVAC' && <RoofDiagramUpload building={initialBuilding} />}

      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} disabled={isSubmitting} className="rounded-full border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50">Cancel</button>
        <button type="submit" disabled={isSubmitting} className="rounded-full bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-600 disabled:cursor-not-allowed disabled:opacity-60">{isSubmitting ? 'Saving…' : initialBuilding ? 'Save changes' : 'Create building'}</button>
      </div>
    </form>
  );
}
