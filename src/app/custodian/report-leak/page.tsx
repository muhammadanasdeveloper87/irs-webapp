'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  FiCamera,
  FiCheck,
  FiHome,
  FiImage,
  FiInfo,
  FiMapPin,
  FiRefreshCw,
  FiSend,
  FiUser,
  FiX,
} from 'react-icons/fi';
import { LuBuilding2, LuDroplets, LuTriangleAlert, LuWind } from 'react-icons/lu';
import Card from '@/client-portal/components/card/Card';
import LeakReported from './LeakReported';
import {
  custodianPortalApi,
  getApiErrorMessage,
  type CustodianBuilding,
  type CustodianLeakCreateValues,
  type CustodianLeakCreated,
  type CustodianRoofSection,
  type CustodianSeverity,
} from '@/services/custodian-portal.service';

type FieldName = 'firstName' | 'lastName' | 'phone' | 'email' | 'buildingId' | 'roofSectionId' | 'description';
type PhotoState = 'queued' | 'uploading' | 'uploaded' | 'failed';
interface PhotoEntry {
  id: string;
  uploadId: string;
  file: File;
  previewUrl: string;
  state: PhotoState;
  progress: number;
  error?: string;
}
interface FormValues {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  buildingId: string;
  roofSectionId: string;
  description: string;
  severity: CustodianSeverity;
}

const MAX_PHOTOS = 10;
const MAX_PHOTO_BYTES = 15 * 1024 * 1024;
const EMPTY_FORM: FormValues = {
  firstName: '', lastName: '', phone: '', email: '', buildingId: '',
  roofSectionId: '', description: '', severity: '',
};
const FIELD_LABELS: Record<FieldName, string> = {
  firstName: 'First name', lastName: 'Last name', phone: 'Phone', email: 'Email',
  buildingId: 'Building', roofSectionId: 'Roof section', description: 'Description',
};
const SEVERITIES: Array<{ value: Exclude<CustodianSeverity, ''>; icon: React.ElementType }> = [
  { value: 'Dripping', icon: LuDroplets },
  { value: 'Active leak', icon: LuTriangleAlert },
  { value: 'Standing water', icon: LuWind },
  { value: 'Not sure', icon: FiInfo },
];
const FIELD_CLASS = 'mt-1.5 h-12 w-full rounded-[14px] border border-transparent bg-[#f3f7fa] px-3.5 text-base font-semibold text-[#12202b] outline-none placeholder:font-medium placeholder:text-[#98a5b3] focus:border-[#0b94d8] disabled:opacity-70 sm:text-sm';
const LABEL_CLASS = 'block text-xs font-bold leading-4 text-[#6b7a8a]';
const CARD_CLASS = '!rounded-3xl !border-0 !bg-white !p-4 !shadow-[0_6px_20px_rgba(30,60,100,0.07)] sm:!p-6';

function validate(values: FormValues): Partial<Record<FieldName, string>> {
  const errors: Partial<Record<FieldName, string>> = {};
  if (!values.firstName.trim()) errors.firstName = 'Enter your first name.';
  if (!values.lastName.trim()) errors.lastName = 'Enter your last name.';
  const digits = values.phone.replace(/\D/g, '').length;
  if (!values.phone.trim()) errors.phone = 'Enter your phone number.';
  else if (!/^\+?[\d\s().-]+$/.test(values.phone.trim()) || digits < 10 || digits > 15) errors.phone = 'Enter a valid phone number with 10 to 15 digits.';
  if (!values.email.trim()) errors.email = 'Enter your email address.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) errors.email = 'Enter a valid email address.';
  if (!values.buildingId) errors.buildingId = 'Select a building.';
  if (!values.roofSectionId) errors.roofSectionId = 'Select a roof section.';
  if (!values.description.trim()) errors.description = 'Describe what you see and where.';
  else if (values.description.trim().length < 10) errors.description = 'Description must be at least 10 characters.';
  return errors;
}

function isSupportedPhoto(file: File): boolean {
  const type = (file.type || '').toLowerCase();
  const name = file.name.toLowerCase();
  return ['image/jpeg', 'image/png', 'image/heic', 'image/heif'].includes(type)
    || /\.(jpe?g|png|heic|heif)$/.test(name);
}

function FieldError({ children }: { children?: React.ReactNode }) {
  return children ? <p role="alert" className="mt-1.5 text-xs font-semibold text-[#c2362b]">{children}</p> : null;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block min-w-0"><span className={LABEL_CLASS}>{label}</span>{children}</label>;
}

export default function ReportLeakPage() {
  const router = useRouter();
  const [form, setForm] = useState<FormValues>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [buildings, setBuildings] = useState<CustodianBuilding[]>([]);
  const [sections, setSections] = useState<CustodianRoofSection[]>([]);
  const [photos, setPhotos] = useState<PhotoEntry[]>([]);
  const [created, setCreated] = useState<CustodianLeakCreated | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [loadingBuildings, setLoadingBuildings] = useState(true);
  const [loadingSections, setLoadingSections] = useState(false);
  const [diagramUrl, setDiagramUrl] = useState<string | null>(null);
  const [diagramError, setDiagramError] = useState('');
  const [diagramLoading, setDiagramLoading] = useState(false);
  const [requestError, setRequestError] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [sending, setSending] = useState(false);
  const submitLock = useRef(false);
  const submissionIdRef = useRef('');
  const selectedBuildingRef = useRef('');
  const photoUrls = useRef(new Set<string>());
  const diagramUrlRef = useRef<string | null>(null);

  const loadBuildings = useCallback(async () => {
    setLoadingBuildings(true);
    setRequestError('');
    try {
      const result = await custodianPortalApi.listBuildings();
      setBuildings(result.data);
    } catch (error) {
      setRequestError(getApiErrorMessage(error));
      setBuildings([]);
    } finally {
      setLoadingBuildings(false);
    }
  }, []);

  useEffect(() => { void loadBuildings(); }, [loadBuildings]);

  useEffect(() => () => {
    photoUrls.current.forEach((url) => URL.revokeObjectURL(url));
    if (diagramUrlRef.current) URL.revokeObjectURL(diagramUrlRef.current);
  }, []);

  const loadDiagram = async (buildingId: string) => {
    if (diagramUrlRef.current) URL.revokeObjectURL(diagramUrlRef.current);
    diagramUrlRef.current = null;
    setDiagramUrl(null);
    setDiagramError('');
    if (!buildingId) return;
    setDiagramLoading(true);
    try {
      const blob = await custodianPortalApi.getRoofDiagram(buildingId);
      const url = URL.createObjectURL(blob);
      if (selectedBuildingRef.current !== buildingId) {
        URL.revokeObjectURL(url);
        return;
      }
      diagramUrlRef.current = url;
      setDiagramUrl(url);
    } catch {
      if (selectedBuildingRef.current === buildingId) {
        setDiagramError('The roof diagram is not available right now. You can retry; the roof section list still works.');
      }
    } finally {
      if (selectedBuildingRef.current === buildingId) setDiagramLoading(false);
    }
  };

  const changeField = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    setForm((previous) => ({ ...previous, [key]: value }));
    if (key in errors) setErrors((previous) => ({ ...previous, [key]: undefined }));
  };

  const chooseBuilding = async (buildingId: string) => {
    selectedBuildingRef.current = buildingId;
    setForm((previous) => ({ ...previous, buildingId, roofSectionId: '' }));
    setErrors((previous) => ({ ...previous, buildingId: undefined, roofSectionId: undefined }));
    setSections([]);
    if (!buildingId) {
      if (diagramUrlRef.current) URL.revokeObjectURL(diagramUrlRef.current);
      diagramUrlRef.current = null;
      setDiagramUrl(null);
      setDiagramError('');
      setDiagramLoading(false);
      return;
    }
    setLoadingSections(true);
    void loadDiagram(buildingId);
    try {
      const result = await custodianPortalApi.listRoofSections(buildingId);
      if (selectedBuildingRef.current === buildingId) setSections(result.data);
    } catch (error) {
      if (selectedBuildingRef.current === buildingId) setRequestError(getApiErrorMessage(error));
    } finally {
      if (selectedBuildingRef.current === buildingId) setLoadingSections(false);
    }
  };

  const addPhotos = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = '';
    const accepted: PhotoEntry[] = [];
    const errorsFound: string[] = [];
    for (const file of selected) {
      if (!isSupportedPhoto(file)) {
        errorsFound.push(`${file.name}: use JPG, PNG or HEIC.`);
        continue;
      }
      if (file.size > MAX_PHOTO_BYTES) {
        errorsFound.push(`${file.name}: photo must be 15 MB or smaller.`);
        continue;
      }
      if (photos.length + accepted.length >= MAX_PHOTOS) {
        errorsFound.push(`You can attach up to ${MAX_PHOTOS} photos.`);
        continue;
      }
      const previewUrl = URL.createObjectURL(file);
      photoUrls.current.add(previewUrl);
      const uploadId = typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(16).slice(2)}-${accepted.length}`;
      accepted.push({ id: uploadId, uploadId, file, previewUrl, state: 'queued', progress: 0 });
    }
    if (accepted.length) setPhotos((previous) => [...previous, ...accepted]);
    setPhotoError(errorsFound.join(' '));
  };

  const removePhoto = (id: string) => {
    const photo = photos.find((item) => item.id === id);
    if (!photo || photo.state === 'uploaded' || photo.state === 'uploading') return;
    URL.revokeObjectURL(photo.previewUrl);
    photoUrls.current.delete(photo.previewUrl);
    setPhotos((previous) => previous.filter((item) => item.id !== id));
    setPhotoError('');
  };

  const updatePhoto = (id: string, patch: Partial<PhotoEntry>) => {
    setPhotos((previous) => previous.map((photo) => photo.id === id ? { ...photo, ...patch } : photo));
  };

  const uploadPendingPhotos = async (reference: string): Promise<boolean> => {
    const pending = photos.filter((photo) => photo.state !== 'uploaded');
    let allUploaded = true;
    for (const photo of pending) {
      updatePhoto(photo.id, { state: 'uploading', progress: 0, error: undefined });
      try {
        await custodianPortalApi.uploadPhoto(reference, photo.file, photo.uploadId, (percent) => updatePhoto(photo.id, { progress: percent }));
        updatePhoto(photo.id, { state: 'uploaded', progress: 100, error: undefined });
      } catch (error) {
        allUploaded = false;
        updatePhoto(photo.id, { state: 'failed', error: getApiErrorMessage(error) });
      }
    }
    return allUploaded;
  };

  const finishOrRetry = async () => {
    if (submitLock.current) return;
    submitLock.current = true;
    setSending(true);
    setRequestError('');
    try {
      let saved = created;
      if (!saved) {
        const validation = validate(form);
        setErrors(validation);
        if (Object.keys(validation).length) {
          const first = Object.keys(validation)[0] as FieldName;
          document.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
          return;
        }
        if (!submissionIdRef.current) {
          submissionIdRef.current = typeof crypto !== 'undefined' && 'randomUUID' in crypto
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(16).slice(2)}-${Math.random().toString(16).slice(2)}`;
        }
        const payload: CustodianLeakCreateValues = {
          submissionId: submissionIdRef.current,
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          phone: form.phone.trim(),
          email: form.email.trim(),
          buildingId: form.buildingId,
          roofSectionId: form.roofSectionId,
          description: form.description.trim(),
          severity: form.severity,
        };
        saved = await custodianPortalApi.createLeak(payload);
        setCreated(saved);
      }

      const allUploaded = await uploadPendingPhotos(saved.reference);
      if (allUploaded) setSubmitted(true);
      else setRequestError('Your leak report has been created. One or more photos still need to upload; retry the failed photos below.');
    } catch (error) {
      setRequestError(getApiErrorMessage(error));
    } finally {
      setSending(false);
      submitLock.current = false;
    }
  };

  const reportAnother = () => {
    photos.forEach((photo) => {
      URL.revokeObjectURL(photo.previewUrl);
      photoUrls.current.delete(photo.previewUrl);
    });
    setForm(EMPTY_FORM);
    setErrors({});
    setPhotos([]);
    setCreated(null);
    submissionIdRef.current = '';
    setSubmitted(false);
    setRequestError('');
    setPhotoError('');
    setSections([]);
    selectedBuildingRef.current = '';
    if (diagramUrlRef.current) URL.revokeObjectURL(diagramUrlRef.current);
    diagramUrlRef.current = null;
    setDiagramUrl(null);
    setDiagramError('');
    setDiagramLoading(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (submitted && created) {
    return (
      <LeakReported
        leak={{ reference: created.reference, building: created.building.name, section: created.section.name, submittedAt: created.createdAt }}
        onReportAnother={reportAnother}
        onViewHistory={() => router.push('/custodian/history')}
      />
    );
  }

  const selectedBuilding = buildings.find((building) => building.id === form.buildingId);
  const uploadedCount = photos.filter((photo) => photo.state === 'uploaded').length;
  const failedCount = photos.filter((photo) => photo.state === 'failed').length;

  return (
    <main className="mx-auto min-h-screen w-full min-w-0 max-w-[1440px] bg-[#f0f5fa] pb-10 pt-3 antialiased">
      <div className="mb-5 px-1 sm:px-0">
        <h1 className="text-2xl font-extrabold leading-9 text-[#12202b] sm:text-[30px]">Report a Leak</h1>
        <p className="mt-1.5 text-sm font-medium leading-5 text-[#6b7a8a]">Tell us what you see. Your report will be sent directly to the IRS team.</p>
      </div>

      {requestError && (
        <div role="alert" className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-medium text-amber-900">
          {requestError}
          {!created && <button type="button" onClick={() => void loadBuildings()} className="ml-2 font-bold underline">Reload buildings</button>}
        </div>
      )}

      {created && (
        <Card className="mb-4 !border border-sky-100 !bg-sky-50 !p-4">
          <div className="flex items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white text-sky-600"><FiCheck /></span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-[#12202b]">Report {created.reference} has been saved.</p>
              <p className="mt-1 text-xs leading-5 text-[#536a7b]">Your report is in the IRS team queue. Complete any photo retries below before finishing.</p>
            </div>
          </div>
        </Card>
      )}

      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_350px] lg:gap-7">
        <div className="min-w-0 space-y-5">
          <Card className={CARD_CLASS}>
            <div className="mb-4 flex items-center gap-2"><span className="grid size-9 place-items-center rounded-xl bg-[#e6f4fc] text-[#0b94d8]"><FiUser /></span><div><h2 className="text-base font-extrabold text-[#12202b]">Your contact details</h2><p className="mt-0.5 text-xs text-[#8b9aa6]">Please enter your details for each report.</p></div></div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="First name *"><input name="firstName" className={FIELD_CLASS} placeholder="Enter first name" value={form.firstName} disabled={Boolean(created) || sending} onChange={(e) => changeField('firstName', e.target.value)} /> <FieldError>{errors.firstName}</FieldError></Field>
              <Field label="Last name *"><input name="lastName" className={FIELD_CLASS} placeholder="Enter last name" value={form.lastName} disabled={Boolean(created) || sending} onChange={(e) => changeField('lastName', e.target.value)} /> <FieldError>{errors.lastName}</FieldError></Field>
              <Field label="Phone *"><input name="phone" type="tel" autoComplete="tel" className={FIELD_CLASS} placeholder="Enter phone number" value={form.phone} disabled={Boolean(created) || sending} onChange={(e) => changeField('phone', e.target.value)} /> <FieldError>{errors.phone}</FieldError></Field>
              <Field label="Email *"><input name="email" type="email" autoComplete="email" className={FIELD_CLASS} placeholder="Enter email address" value={form.email} disabled={Boolean(created) || sending} onChange={(e) => changeField('email', e.target.value)} /> <FieldError>{errors.email}</FieldError></Field>
            </div>
          </Card>

          <Card className={CARD_CLASS}>
            <div className="mb-4 flex items-center gap-2"><span className="grid size-9 place-items-center rounded-xl bg-[#e6f4fc] text-[#0b94d8]"><LuBuilding2 /></span><div><h2 className="text-base font-extrabold text-[#12202b]">Building and roof section</h2><p className="mt-0.5 text-xs text-[#8b9aa6]">Only active Roofing and Roofing + HVAC buildings are shown.</p></div></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Building *">
                <select name="buildingId" className={FIELD_CLASS} value={form.buildingId} disabled={Boolean(created) || sending || loadingBuildings} onChange={(e) => void chooseBuilding(e.target.value)}>
                  <option value="">{loadingBuildings ? 'Loading buildings…' : 'Select building'}</option>
                  {buildings.map((building) => <option key={building.id} value={building.id}>{building.name}</option>)}
                </select>
                <FieldError>{errors.buildingId}</FieldError>
              </Field>
              <Field label="Roof section *">
                <select name="roofSectionId" className={FIELD_CLASS} value={form.roofSectionId} disabled={Boolean(created) || sending || !form.buildingId || loadingSections} onChange={(e) => changeField('roofSectionId', e.target.value)}>
                  <option value="">{!form.buildingId ? 'Select a building first' : loadingSections ? 'Loading sections…' : 'Select roof section'}</option>
                  {sections.map((section) => <option key={section.id} value={section.id}>{section.label}{section.squareFeet ? ` · ${new Intl.NumberFormat('en-US').format(section.squareFeet)} sq ft` : ''}</option>)}
                </select>
                <FieldError>{errors.roofSectionId}</FieldError>
              </Field>
            </div>
            {form.buildingId && !loadingSections && sections.length === 0 && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs font-semibold text-amber-800">No active roof sections are set up for this building. Please contact IRS before submitting a report.</p>}
            {form.buildingId && (
              <div className="mt-4 overflow-hidden rounded-2xl border border-slate-100 bg-[#f8fafc]">
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3"><div className="flex items-center gap-2 text-xs font-extrabold text-[#475569]"><FiMapPin className="text-sky-600" /> Roof diagram</div><button type="button" onClick={() => void loadDiagram(form.buildingId)} disabled={diagramLoading || Boolean(created)} className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-700 disabled:opacity-50"><FiRefreshCw className={diagramLoading ? 'animate-spin' : ''} /> Retry</button></div>
                <div className="p-3">
                  {diagramLoading ? <div className="grid min-h-32 place-items-center text-xs font-medium text-slate-400">Loading roof diagram…</div>
                    : diagramUrl ? <img src={diagramUrl} alt={`Labelled roof diagram for ${selectedBuilding?.name || 'building'}`} className="max-h-80 w-full rounded-xl bg-white object-contain" />
                      : <div className="grid min-h-32 place-items-center rounded-xl border border-dashed border-slate-200 bg-white px-4 text-center"><div><FiImage className="mx-auto size-6 text-slate-300" /><p className="mt-2 text-xs font-semibold text-slate-600">{selectedBuilding?.hasRoofDiagram ? 'Roof diagram could not be loaded.' : 'No roof diagram has been uploaded yet.'}</p><p className="mt-1 text-[11px] text-slate-400">You can still choose a roof section from the list.</p></div></div>}
                  {diagramError && <p role="status" className="mt-2 text-xs text-amber-700">{diagramError}</p>}
                </div>
              </div>
            )}
          </Card>

          <Card className={CARD_CLASS}>
            <div className="mb-4 flex items-center gap-2"><span className="grid size-9 place-items-center rounded-xl bg-[#e6f4fc] text-[#0b94d8]"><LuDroplets /></span><div><h2 className="text-base font-extrabold text-[#12202b]">Leak details</h2><p className="mt-0.5 text-xs text-[#8b9aa6]">Describe what is happening and where.</p></div></div>
            <Field label="Description *">
              <textarea name="description" rows={5} maxLength={2000} className="mt-1.5 w-full resize-y rounded-[14px] border border-transparent bg-[#f3f7fa] px-3.5 py-3 text-base font-semibold text-[#12202b] outline-none placeholder:font-medium placeholder:text-[#98a5b3] focus:border-[#0b94d8] disabled:opacity-70 sm:text-sm" placeholder="Describe what you see and where it is (at least 10 characters)" value={form.description} disabled={Boolean(created) || sending} onChange={(e) => changeField('description', e.target.value)} />
              <div className="mt-1 flex justify-between gap-2"><FieldError>{errors.description}</FieldError><span className="ml-auto text-[11px] text-slate-400">{form.description.length}/2,000</span></div>
            </Field>
            <div className="mt-4">
              <span className={LABEL_CLASS}>How bad is it? (optional)</span>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {SEVERITIES.map(({ value, icon: Icon }) => {
                  const active = form.severity === value;
                  return <label key={value} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold ${active ? 'bg-[#007cba] text-white' : 'bg-[#f3f7fa] text-[#536475] hover:bg-sky-50'} ${created || sending ? 'pointer-events-none opacity-70' : ''}`}><input type="radio" name="severity" value={value} checked={active} onChange={() => changeField('severity', value)} className="sr-only" /><Icon className="size-4 shrink-0" />{value}</label>;
                })}
              </div>
            </div>
            <div className="mt-5 border-t border-slate-100 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2"><span className={LABEL_CLASS}>Photos (optional)</span><span className="text-[11px] font-semibold text-slate-400">JPG, PNG or HEIC · 15 MB each · up to 10</span></div>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {photos.map((photo) => (
                  <div key={photo.id} className="overflow-hidden rounded-xl border border-slate-100 bg-white">
                    <div className="relative h-24 bg-slate-50">
                      <img src={photo.previewUrl} alt={photo.file.name} className="h-full w-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                      {(photo.state === 'queued' || photo.state === 'failed') && !created && <button type="button" onClick={() => removePhoto(photo.id)} disabled={sending} aria-label={`Remove ${photo.file.name}`} className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-slate-900/75 text-white"><FiX /></button>}
                      {photo.state === 'uploaded' && <span className="absolute right-1.5 top-1.5 rounded-full bg-emerald-600 p-1 text-white"><FiCheck className="size-3" /></span>}
                    </div>
                    <div className="p-2"><p className="truncate text-[11px] font-bold text-slate-600" title={photo.file.name}>{photo.file.name}</p><div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${photo.state === 'failed' ? 'bg-rose-500' : photo.state === 'uploaded' ? 'bg-emerald-500' : 'bg-sky-500'}`} style={{ width: `${photo.progress}%` }} /></div><p className={`mt-1 text-[10px] font-semibold ${photo.state === 'failed' ? 'text-rose-600' : photo.state === 'uploaded' ? 'text-emerald-700' : 'text-slate-400'}`}>{photo.state === 'uploaded' ? 'Uploaded' : photo.state === 'uploading' ? `Uploading ${photo.progress}%` : photo.state === 'failed' ? 'Upload failed — retry' : 'Ready to upload'}</p>{photo.error && <p className="mt-1 line-clamp-2 text-[10px] text-rose-600">{photo.error}</p>}</div>
                  </div>
                ))}
                {!created && photos.length < MAX_PHOTOS && (
                  <label
                    aria-disabled={sending}
                    className={`flex min-h-[142px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-sky-300 bg-sky-50/60 px-3 text-center text-xs font-bold text-sky-700 hover:bg-sky-50 ${sending ? 'pointer-events-none opacity-50' : 'cursor-pointer'}`}
                  >
                    <FiCamera className="size-5" />
                    Add photos
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/heic,image/heif,.heic,.heif"
                      multiple
                      onChange={addPhotos}
                      disabled={sending}
                      className="sr-only"
                    />
                  </label>
                )}
              </div>
              {photoError && <p role="alert" className="mt-2 text-xs font-semibold text-rose-600">{photoError}</p>}
              {created && photos.length > 0 && <p className="mt-2 text-xs font-semibold text-slate-500">{uploadedCount} of {photos.length} photos uploaded{failedCount ? ` · ${failedCount} need retry` : ''}.</p>}
            </div>
          </Card>
        </div>

        <aside className="min-w-0 space-y-5 lg:sticky lg:top-[92px]">
          <Card className={CARD_CLASS}>
            <h2 className="text-base font-extrabold text-[#12202b]">Your report</h2>
            <dl className="mt-4 space-y-3.5">
              <div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-xl bg-[#f3f7fa] text-slate-500"><LuBuilding2 /></span><dt className="text-xs font-medium text-slate-500">Building</dt><dd className="ml-auto max-w-[55%] truncate text-right text-xs font-bold text-slate-800">{selectedBuilding?.name || 'Not selected'}</dd></div>
              <div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-xl bg-[#f3f7fa] text-slate-500"><FiHome /></span><dt className="text-xs font-medium text-slate-500">Section</dt><dd className="ml-auto max-w-[55%] truncate text-right text-xs font-bold text-slate-800">{sections.find((section) => section.id === form.roofSectionId)?.label || 'Not selected'}</dd></div>
              <div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-xl bg-[#f3f7fa] text-slate-500"><FiUser /></span><dt className="text-xs font-medium text-slate-500">Contact</dt><dd className="ml-auto max-w-[55%] truncate text-right text-xs font-bold text-slate-800">{`${form.firstName} ${form.lastName}`.trim() || 'Not added'}</dd></div>
              <div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-xl bg-[#f3f7fa] text-slate-500"><FiCamera /></span><dt className="text-xs font-medium text-slate-500">Photos</dt><dd className="ml-auto text-right text-xs font-bold text-slate-800">{photos.length} attached</dd></div>
            </dl>
            <div className="mt-5 border-t border-slate-100 pt-4">
              {created && failedCount > 0 ? (
                <button type="button" disabled={sending} onClick={() => void finishOrRetry()} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-amber-500 px-4 text-sm font-bold text-white hover:bg-amber-600 disabled:opacity-50"><FiRefreshCw className={sending ? 'animate-spin' : ''} />{sending ? 'Retrying photos…' : `Retry ${failedCount} failed photo${failedCount === 1 ? '' : 's'}`}</button>
              ) : (
                <button type="button" disabled={sending || loadingBuildings || (Boolean(form.buildingId) && (loadingSections || sections.length === 0))} onClick={() => void finishOrRetry()} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#007cba] px-4 text-sm font-bold text-white shadow-[0_6px_16px_rgba(0,124,186,0.22)] hover:bg-[#006aa0] disabled:cursor-not-allowed disabled:opacity-50"><FiSend />{sending ? (created ? 'Uploading photos…' : 'Sending report…') : created ? 'Finish report' : 'Submit report'}</button>
              )}
              {created && photos.every((photo) => photo.state === 'uploaded') && <button type="button" disabled={sending} onClick={() => setSubmitted(true)} className="mt-2 w-full rounded-full border border-slate-200 px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50">Continue to confirmation</button>}
              <p className="mt-3 flex items-start gap-2 text-[11px] leading-4 text-slate-400"><FiInfo className="mt-0.5 shrink-0" />Submit is disabled while sending. Your report is saved only after the server confirms it.</p>
            </div>
          </Card>
          <Card className="!rounded-3xl !border-0 !bg-[#007cba] !p-5 !text-white !shadow-none">
            <h2 className="text-base font-extrabold">What happens next</h2>
            <ol className="mt-4 space-y-4">{[{ title: 'Reported', text: 'Your report receives a reference number.' }, { title: 'IRS reviews', text: 'Your report enters the team queue.' }, { title: 'Crew assigned', text: 'The team reviews and tracks progress.' }].map((step, index) => <li key={step.title} className="flex gap-3"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#0e2433] text-xs font-bold">{index + 1}</span><div><p className="text-sm font-bold">{step.title}</p><p className="mt-0.5 text-xs leading-4 text-sky-100">{step.text}</p></div></li>)}</ol>
          </Card>
        </aside>
      </div>
    </main>
  );
}
