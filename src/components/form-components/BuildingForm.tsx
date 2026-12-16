'use client';

import { useForm } from 'react-hook-form';
import type { ClientRecord } from '@/services/clients.service';
import type { BuildingFormValues, BuildingRecord } from '@/services/buildings.service';

interface BuildingFormProps {
  initialBuilding: BuildingRecord | null;
  clients: ClientRecord[];
  onSubmit: (values: BuildingFormValues) => Promise<void>;
  onCancel: () => void;
  isSubmitting: boolean;
}

const fieldClassName = 'mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-100 disabled:bg-slate-50';
const labelClassName = 'block text-xs font-semibold text-slate-600';

export default function BuildingForm({ initialBuilding, clients, onSubmit, onCancel, isSubmitting }: BuildingFormProps) {
  const form = useForm<BuildingFormValues>({
    defaultValues: {
      name: initialBuilding?.name ?? '',
      address: initialBuilding?.address ?? '',
      clientId: initialBuilding?.clientId ?? '',
      type: initialBuilding?.type ?? 'ROOFING',
    },
  });

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
      <div>
        <label className={labelClassName} htmlFor="building-name">Building name *</label>
        <input
          id="building-name"
          {...form.register('name', { required: 'Building name is required.', maxLength: { value: 160, message: 'Use 160 characters or fewer.' } })}
          className={fieldClassName}
          placeholder="e.g. Harbor Plaza"
          disabled={isSubmitting}
        />
        {form.formState.errors.name && <p className="mt-1 text-xs text-rose-600">{form.formState.errors.name.message}</p>}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClassName} htmlFor="building-address">Address</label>
          <input
            id="building-address"
            {...form.register('address', { maxLength: { value: 500, message: 'Use 500 characters or fewer.' } })}
            className={fieldClassName}
            placeholder="Street address"
            disabled={isSubmitting}
          />
          {form.formState.errors.address && <p className="mt-1 text-xs text-rose-600">{form.formState.errors.address.message}</p>}
        </div>
        <div>
          <label className={labelClassName} htmlFor="building-type">Service type *</label>
          <select id="building-type" {...form.register('type', { required: true })} className={fieldClassName} disabled={isSubmitting}>
            <option value="ROOFING">Roofing</option>
            <option value="HVAC">HVAC</option>
            <option value="BOTH">Roofing + HVAC</option>
          </select>
        </div>
      </div>

      <div>
        <label className={labelClassName} htmlFor="building-client">Linked client</label>
        <select id="building-client" {...form.register('clientId')} className={fieldClassName} disabled={isSubmitting}>
          <option value="">No client assigned</option>
          {clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
        </select>
        <p className="mt-1 text-xs text-slate-400">Only active clients can be linked to a building.</p>
      </div>

      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} disabled={isSubmitting} className="rounded-full border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50">Cancel</button>
        <button type="submit" disabled={isSubmitting} className="rounded-full bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-600 disabled:cursor-not-allowed disabled:opacity-60">{isSubmitting ? 'Saving…' : initialBuilding ? 'Save changes' : 'Create building'}</button>
      </div>
    </form>
  );
}
