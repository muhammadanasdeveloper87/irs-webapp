'use client';

import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import type { ClientFormValues, ClientRecord } from '@/services/clients.service';

interface ClientFormProps {
  initialClient?: ClientRecord | null;
  onSubmit: (values: ClientFormValues) => Promise<void>;
  onCancel: () => void;
  isSubmitting?: boolean;
  onSendResetLink?: () => Promise<void>;
  isSendingResetLink?: boolean;
}

const inputClass = 'w-full rounded-2xl bg-[#f4f7fb] border border-transparent focus:border-[#38bdf8] focus:bg-white focus:outline-none p-3.5 text-sm font-medium text-slate-800 transition-all';
const labelClass = 'block text-xs font-semibold text-slate-500 mb-1.5';

export default function Clientform({
  initialClient,
  onSubmit,
  onCancel,
  isSubmitting = false,
  onSendResetLink,
  isSendingResetLink = false,
}: ClientFormProps) {
  const form = useForm<ClientFormValues>({
    defaultValues: {
      name: initialClient?.name ?? '',
      contactName: initialClient?.contactName ?? '',
      address: initialClient?.address ?? '',
      phone: initialClient?.phone ?? '',
      email: initialClient?.email ?? '',
      services: initialClient?.services ?? 'ROOFING',
      portalStatus: initialClient?.portalStatus ?? 'NOT_SETUP',
    },
  });

  useEffect(() => {
    form.reset({
      name: initialClient?.name ?? '',
      contactName: initialClient?.contactName ?? '',
      address: initialClient?.address ?? '',
      phone: initialClient?.phone ?? '',
      email: initialClient?.email ?? '',
      services: initialClient?.services ?? 'ROOFING',
      portalStatus: initialClient?.portalStatus ?? 'NOT_SETUP',
    });
  }, [initialClient, form.reset]);

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <p className="-mt-2 text-sm text-slate-500 font-medium">
        Add the organization profile and service details.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={labelClass} htmlFor="client-name">Organization</label>
          <input
            id="client-name"
            {...form.register('name', { required: 'Organization name is required.', maxLength: { value: 160, message: 'Maximum 160 characters.' } })}
            className={inputClass}
            placeholder="e.g. Harbor Group"
          />
          {form.formState.errors.name && <p className="mt-1 text-xs text-rose-600">{form.formState.errors.name.message}</p>}
        </div>
        <div>
          <label className={labelClass} htmlFor="client-contact">Primary contact</label>
          <input
            id="client-contact"
            {...form.register('contactName', { maxLength: { value: 160, message: 'Maximum 160 characters.' } })}
            className={inputClass}
            placeholder="e.g. Maria Lopez"
          />
          {form.formState.errors.contactName && <p className="mt-1 text-xs text-rose-600">{form.formState.errors.contactName.message}</p>}
        </div>
      </div>

      <div>
        <label className={labelClass} htmlFor="client-address">Address</label>
        <input
          id="client-address"
          {...form.register('address', { maxLength: { value: 500, message: 'Maximum 500 characters.' } })}
          className={inputClass}
          placeholder="Street, city, state"
        />
        {form.formState.errors.address && <p className="mt-1 text-xs text-rose-600">{form.formState.errors.address.message}</p>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={labelClass} htmlFor="client-phone">Phone</label>
          <input
            id="client-phone"
            {...form.register('phone', { maxLength: { value: 40, message: 'Maximum 40 characters.' } })}
            className={inputClass}
            placeholder="(312) 555-0148"
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="client-email">Email</label>
          <input
            id="client-email"
            type="email"
            {...form.register('email', { maxLength: { value: 254, message: 'Maximum 254 characters.' } })}
            className={inputClass}
            placeholder="name@company.com"
          />
          {form.formState.errors.email && <p className="mt-1 text-xs text-rose-600">{form.formState.errors.email.message}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={labelClass} htmlFor="client-services">Services</label>
          <select id="client-services" {...form.register('services')} className={inputClass}>
            <option value="ROOFING">Roofing</option>
            <option value="HVAC">HVAC</option>
            <option value="BOTH">Roofing + HVAC</option>
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor="client-portal-status">Client portal status</label>
          <select id="client-portal-status" {...form.register('portalStatus')} className={inputClass}>
            <option value="NOT_SETUP">Not set up</option>
            <option value="INVITED">Invited</option>
            <option value="ACTIVE">Active</option>
          </select>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3">
        <p className="text-xs leading-relaxed text-slate-500">
          Client and custodian user accounts are managed separately. Passwords are never stored on the Client profile.
        </p>
      </div>

      {/* <div className="flex justify-end gap-3 pt-2">
        <button type="button" onClick={onCancel} disabled={isSubmitting} className="rounded-full border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 disabled:opacity-50">
          Cancel
        </button>
        <button type="submit" disabled={isSubmitting} className="rounded-full bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-600 disabled:opacity-50">
          {isSubmitting ? 'Saving...' : initialClient ? 'Save changes' : 'Add client'}
        </button>
      </div> */}

            <div className="flex flex-col gap-4 pt-3 sm:flex-row sm:items-center sm:justify-between">

        {/* Password Reset Button - Edit Mode Only */}
        {initialClient && initialClient.email && onSendResetLink && (
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => void onSendResetLink()}
              disabled={isSubmitting || isSendingResetLink}
              className="rounded-full border border-sky-200 bg-sky-50 px-5 py-2.5 text-sm font-semibold text-sky-700 hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSendingResetLink
                ? 'Sending Reset Link...'
                : 'Send Reset Link'}
            </button>

            <p className="text-xs text-slate-500">
              Send a secure password reset link to the client's email.
            </p>
          </div>
        )}

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting || isSendingResetLink}
            className="rounded-full border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={isSubmitting || isSendingResetLink}
            className="rounded-full bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-600 disabled:opacity-50"
          >
            {isSubmitting
              ? 'Saving...'
              : initialClient
                ? 'Save changes'
                : 'Add client'}
          </button>
        </div>
      </div>
    </form>
  );
}
